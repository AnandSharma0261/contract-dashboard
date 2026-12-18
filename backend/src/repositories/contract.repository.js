const Contract = require('../models/contract.model');

const USER_FIELDS = 'name email';

async function create(data, session) {
  const [doc] = await Contract.create([data], { session });
  return doc;
}

const findById = (id, { includeDeleted = false } = {}) => {
  const filter = { _id: id };
  if (!includeDeleted) filter.isDeleted = false;
  return Contract.findOne(filter).populate('owner', USER_FIELDS).populate('updatedBy', USER_FIELDS);
};

async function list({ filter, sort, page, limit }) {
  const [items, total] = await Promise.all([
    Contract.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-description')
      .populate('owner', USER_FIELDS)
      .lean(),
    Contract.countDocuments(filter),
  ]);
  return { items: items.map(toPlain), total };
}

// only updates if nobody else changed it since `expectedVersion`
const updateIfVersion = (id, expectedVersion, set, session) =>
  Contract.findOneAndUpdate(
    { _id: id, isDeleted: false, version: expectedVersion },
    { $set: set, $inc: { version: 1 } },
    { returnDocument: 'after', runValidators: true, session }
  );

const exists = (id) => Contract.exists({ _id: id, isDeleted: false });

const setDeleted = (id, deleted, userId, session) =>
  Contract.findOneAndUpdate(
    { _id: id, isDeleted: !deleted },
    deleted
      ? { $set: { isDeleted: true, deletedAt: new Date(), deletedBy: userId } }
      : { $set: { isDeleted: false }, $unset: { deletedAt: 1, deletedBy: 1 } },
    { returnDocument: 'after', session }
  );

async function statusCounts(match) {
  const rows = await Contract.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  return rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});
}

const countWhere = (filter) => Contract.countDocuments(filter);

const findRecent = (filter, limit = 5) =>
  Contract.find(filter).sort({ updatedAt: -1 }).limit(limit).select('title status updatedAt endDate').lean();

const findToExpire = (now) =>
  Contract.find({ isDeleted: false, status: { $in: ['Active', 'Executed'] }, endDate: { $lt: now } })
    .select('_id status version')
    .lean();

// streams rows for csv export without loading all in memory
const cursor = (filter, sort) =>
  Contract.find(filter).sort(sort).populate('owner', USER_FIELDS).lean().cursor();

const plainUser = (u) => (u && u._id ? { id: u._id, name: u.name, email: u.email } : u);

function toPlain(doc) {
  const { _id, ...rest } = doc;
  return { id: _id, ...rest, owner: plainUser(doc.owner) };
}

module.exports = {
  create,
  findById,
  list,
  updateIfVersion,
  exists,
  setDeleted,
  statusCounts,
  countWhere,
  findRecent,
  findToExpire,
  cursor,
};
