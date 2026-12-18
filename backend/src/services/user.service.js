const userRepo = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');
const { escapeRegex } = require('../utils/text');

async function list({ page, limit, search }) {
  const rx = search ? new RegExp(escapeRegex(search), 'i') : undefined;
  const { items, total } = await userRepo.list({ page, limit, search: rx });
  return { items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

async function update(actor, id, changes) {
  const target = await userRepo.findById(id);
  if (!target) throw ApiError.notFound('User not found');

  const losingAdmin =
    target.role === 'admin' && (changes.role === 'user' || changes.isActive === false);

  if (losingAdmin && String(target._id) === String(actor._id)) {
    throw ApiError.unprocessable("You can't remove your own admin access");
  }
  // always keep at least one admin around
  if (losingAdmin && (await userRepo.countAdmins()) <= 1) {
    throw ApiError.unprocessable('At least one active admin is required');
  }

  return userRepo.updateById(id, changes);
}

module.exports = { list, update };
