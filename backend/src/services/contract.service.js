const contractRepo = require('../repositories/contract.repository');
const versionRepo = require('../repositories/version.repository');
const auditRepo = require('../repositories/audit.repository');
const { ACTIONS } = require('../models/auditLog.model');
const { withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { escapeRegex } = require('../utils/text');
const { diffSnapshots, TRACKED_FIELDS } = require('../utils/diff');
const { STATUS, TRANSITIONS, canTransition, isEditable } = require('../utils/statusFlow');
const cache = require('./cache.service');
const { emitContractEvent } = require('../socket');

const CONTENT_FIELDS = ['title', 'description', 'parties', 'startDate', 'endDate'];

const isAdmin = (user) => user.role === 'admin';
const ownerId = (c) => String(c.owner?._id || c.owner);
const isOwner = (c, user) => ownerId(c) === String(user._id);
const isParty = (c, user) => (c.parties || []).some((p) => p.email && p.email === user.email);

function permissionsFor(c, user) {
  const manage = isAdmin(user) || isOwner(c, user);
  return {
    canView: manage || isParty(c, user),
    canEdit: manage && !c.isDeleted,
    canDelete: manage && !c.isDeleted,
    canRestore: isAdmin(user) && c.isDeleted,
  };
}

// what a normal user is allowed to see in lists
const visibilityFilter = (user) =>
  isAdmin(user) ? {} : { $or: [{ owner: user._id }, { 'parties.email': user.email }] };

const snapshotOf = (c) => ({
  title: c.title,
  description: c.description || '',
  parties: (c.parties || []).map((p) => ({ name: p.name, email: p.email || '', role: p.role || '' })),
  startDate: c.startDate || null,
  endDate: c.endDate || null,
  status: c.status,
});

// rules a contract must meet before it can be in a given status
function checkStatusRules(next) {
  if ([STATUS.ACTIVE, STATUS.EXECUTED].includes(next.status)) {
    const problems = [];
    if (!next.startDate || !next.endDate) problems.push({ field: 'startDate', message: 'Start and end date are required' });
    if ((next.parties || []).length < 2) problems.push({ field: 'parties', message: 'At least two parties are required' });
    if (problems.length) throw ApiError.unprocessable(`Contract can't be ${next.status} yet`, problems);
  }
  if (next.startDate && next.endDate && new Date(next.endDate) < new Date(next.startDate)) {
    throw ApiError.badRequest('Validation failed', [{ field: 'endDate', message: 'End date must be on or after start date' }]);
  }
}

function toResponse(c, user) {
  const json = typeof c.toJSON === 'function' ? c.toJSON() : c;
  return {
    ...json,
    permissions: permissionsFor(c, user),
    allowedTransitions: c.isDeleted ? [] : TRANSITIONS[c.status] || [],
  };
}

async function afterWrite(type, contract, actor) {
  await cache.invalidateContracts();
  emitContractEvent(type, contract, actor);
}

async function loadForUser(id, user, { includeDeleted = false } = {}) {
  const contract = await contractRepo.findById(id, { includeDeleted: includeDeleted && isAdmin(user) });
  // 404 instead of 403 so we don't leak that the id exists
  if (!contract || !permissionsFor(contract, user).canView) throw ApiError.notFound('Contract not found');
  return contract;
}

async function create(user, data) {
  const doc = {
    title: data.title,
    description: data.description || '',
    parties: data.parties,
    startDate: data.startDate || undefined,
    endDate: data.endDate || undefined,
    status: data.status,
  };
  checkStatusRules(doc);

  const contract = await withTransaction(async (session) => {
    const created = await contractRepo.create({ ...doc, owner: user._id, updatedBy: user._id }, session);
    await versionRepo.create(
      {
        contract: created._id,
        version: 1,
        snapshot: snapshotOf(created),
        changedFields: TRACKED_FIELDS,
        changedBy: user._id,
        note: 'Initial version',
      },
      session
    );
    await auditRepo.create(
      { contract: created._id, action: ACTIONS.CREATED, actor: user._id, message: `Created as ${created.status}` },
      session
    );
    return created;
  });

  await afterWrite('created', contract, user);
  return toResponse(await contractRepo.findById(contract._id), user);
}

// shared by normal updates and the expiry job
async function commitChange({ current, changes, expectedVersion, actor, note, systemAction }) {
  const before = snapshotOf(current);
  const after = { ...before, ...changes };
  const diff = diffSnapshots(before, after);
  if (!diff.length) return { contract: current, changed: false };

  const changedFields = diff.map((d) => d.field);
  const statusChanged = changedFields.includes('status');
  const actorId = actor?._id;

  const set = { ...changes };
  if (actorId) set.updatedBy = actorId;

  const updated = await withTransaction(async (session) => {
    const doc = await contractRepo.updateIfVersion(current._id, expectedVersion, set, session);
    if (!doc) {
      throw ApiError.conflict('This contract was changed by someone else. Reload and try again.', {
        yourVersion: expectedVersion,
      });
    }

    await versionRepo.create(
      { contract: doc._id, version: doc.version, snapshot: snapshotOf(doc), changedFields, changedBy: actorId, note },
      session
    );

    const otherFields = changedFields.filter((f) => f !== 'status');
    if (otherFields.length) {
      await auditRepo.create(
        {
          contract: doc._id,
          action: ACTIONS.UPDATED,
          actor: actorId,
          message: `Updated ${otherFields.join(', ')}`,
          meta: { version: doc.version, fields: otherFields },
        },
        session
      );
    }
    if (statusChanged) {
      await auditRepo.create(
        {
          contract: doc._id,
          action: systemAction || ACTIONS.STATUS_CHANGED,
          actor: actorId,
          message: `Status changed from ${before.status} to ${after.status}`,
          meta: { version: doc.version, from: before.status, to: after.status, note },
        },
        session
      );
    }
    return doc;
  });

  await afterWrite('updated', updated, actor);
  return { contract: updated, changed: true };
}

async function update(user, id, body) {
  const current = await loadForUser(id, user);
  if (!permissionsFor(current, user).canEdit) throw ApiError.forbidden('Only the owner or an admin can edit this contract');

  const { version, note, ...fields } = body;

  // quick check, the real guard is the conditional update in the db
  if (version !== current.version) {
    throw ApiError.conflict('This contract was changed by someone else. Reload and try again.', {
      yourVersion: version,
      currentVersion: current.version,
    });
  }

  const changes = {};
  for (const key of [...CONTENT_FIELDS, 'status']) {
    if (fields[key] !== undefined) changes[key] = fields[key];
  }

  const before = snapshotOf(current);
  const contentTouched = diffSnapshots(before, { ...before, ...changes }).some((d) => d.field !== 'status');
  if (contentTouched && !isEditable(current.status)) {
    throw ApiError.unprocessable(`${current.status} contracts can't be edited, only their status can change`);
  }

  if (changes.status && !canTransition(current.status, changes.status)) {
    throw ApiError.unprocessable(`Status can't go from ${current.status} to ${changes.status}`, {
      allowed: TRANSITIONS[current.status],
    });
  }

  checkStatusRules({ ...before, ...changes });

  const { contract, changed } = await commitChange({ current, changes, expectedVersion: version, actor: user, note });
  const fresh = changed ? await contractRepo.findById(contract._id) : contract;
  return toResponse(fresh, user);
}

const changeStatus = (user, id, { status, version, note }) => update(user, id, { status, version, note });

async function remove(user, id) {
  const current = await loadForUser(id, user);
  if (!permissionsFor(current, user).canDelete) throw ApiError.forbidden('Only the owner or an admin can delete this contract');

  const deleted = await withTransaction(async (session) => {
    const doc = await contractRepo.setDeleted(id, true, user._id, session);
    if (!doc) throw ApiError.notFound('Contract not found');
    await auditRepo.create({ contract: doc._id, action: ACTIONS.DELETED, actor: user._id, message: 'Moved to trash' }, session);
    return doc;
  });

  await afterWrite('deleted', deleted, user);
}

async function restore(user, id) {
  const restored = await withTransaction(async (session) => {
    const doc = await contractRepo.setDeleted(id, false, user._id, session);
    if (!doc) throw ApiError.notFound('Deleted contract not found');
    await auditRepo.create({ contract: doc._id, action: ACTIONS.RESTORED, actor: user._id, message: 'Restored from trash' }, session);
    return doc;
  });

  await afterWrite('restored', restored, user);
  return toResponse(await contractRepo.findById(restored._id), user);
}

const getById = async (user, id) => toResponse(await loadForUser(id, user, { includeDeleted: true }), user);

function buildListFilter(user, q) {
  if (q.deleted === 'only' && !isAdmin(user)) throw ApiError.forbidden('Only admins can see deleted contracts');

  const and = [{ isDeleted: q.deleted === 'only' }];
  const visible = visibilityFilter(user);
  if (Object.keys(visible).length) and.push(visible);
  if (q.mine === 'true') and.push({ owner: user._id });

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({ $or: [{ title: rx }, { 'parties.name': rx }] });
  }
  if (q.status?.length) and.push({ status: { $in: q.status } });

  if (q.from || q.to) {
    const range = {};
    if (q.from) range.$gte = q.from;
    if (q.to) {
      // include the whole "to" day
      const end = new Date(q.to);
      end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
    and.push({ [q.dateField]: range });
  }

  return { $and: and };
}

const buildSort = (q) => ({ [q.sortBy]: q.order === 'asc' ? 1 : -1, _id: q.order === 'asc' ? 1 : -1 });

async function list(user, q) {
  const filter = buildListFilter(user, q);
  const scope = isAdmin(user) ? 'admin' : `u:${user._id}`;

  return cache.remember(`list:${scope}`, q, async () => {
    const { items, total } = await contractRepo.list({ filter, sort: buildSort(q), page: q.page, limit: q.limit });
    return {
      items: items.map((c) => ({
        ...c,
        permissions: permissionsFor(c, user),
      })),
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / q.limit)),
      },
    };
  });
}

async function stats(user) {
  const scope = isAdmin(user) ? 'admin' : `u:${user._id}`;
  return cache.remember(`stats:${scope}`, {}, async () => {
    const base = { isDeleted: false, ...visibilityFilter(user) };
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [byStatus, expiringSoon, recent] = await Promise.all([
      contractRepo.statusCounts(base),
      contractRepo.countWhere({ ...base, status: { $in: [STATUS.ACTIVE, STATUS.EXECUTED] }, endDate: { $gte: now, $lte: in30 } }),
      contractRepo.findRecent(base, 5),
    ]);

    const counts = Object.fromEntries(Object.values(STATUS).map((s) => [s, byStatus[s] || 0]));
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      total,
      byStatus: counts,
      expiringSoon,
      recent: recent.map(({ _id, ...r }) => ({ id: _id, ...r })),
    };
  });
}

async function listVersions(user, id) {
  await loadForUser(id, user, { includeDeleted: true });
  return versionRepo.listByContract(id);
}

async function getVersion(user, id, version) {
  await loadForUser(id, user, { includeDeleted: true });
  const doc = await versionRepo.findOne(id, version);
  if (!doc) throw ApiError.notFound(`Version ${version} not found`);
  return doc;
}

async function compareVersions(user, id, from, to) {
  await loadForUser(id, user, { includeDeleted: true });
  const [a, b] = await Promise.all([versionRepo.findOne(id, from), versionRepo.findOne(id, to)]);
  if (!a || !b) throw ApiError.notFound('One of the versions was not found');
  return {
    from: a,
    to: b,
    changes: diffSnapshots(a.snapshot.toObject ? a.snapshot.toObject() : a.snapshot, b.snapshot.toObject ? b.snapshot.toObject() : b.snapshot),
  };
}

async function activity(user, id, { page, limit }) {
  await loadForUser(id, user, { includeDeleted: true });
  const { items, total } = await auditRepo.listByContract(id, { page, limit });
  return { items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

// marks contracts past their end date as expired
async function expireOverdue(now = new Date()) {
  const due = await contractRepo.findToExpire(now);
  let count = 0;
  for (const c of due) {
    try {
      const current = await contractRepo.findById(c._id);
      if (!current) continue;
      const { changed } = await commitChange({
        current,
        changes: { status: STATUS.EXPIRED },
        expectedVersion: current.version,
        actor: null,
        note: 'End date passed',
        systemAction: ACTIONS.AUTO_EXPIRED,
      });
      if (changed) count += 1;
    } catch (err) {
      // someone edited it at the same time, next run will pick it up
      if (err.statusCode !== 409) throw err;
    }
  }
  return count;
}

module.exports = {
  create,
  update,
  changeStatus,
  remove,
  restore,
  getById,
  list,
  stats,
  listVersions,
  getVersion,
  compareVersions,
  activity,
  expireOverdue,
  buildListFilter,
  buildSort,
  loadForUser,
  permissionsFor,
};
