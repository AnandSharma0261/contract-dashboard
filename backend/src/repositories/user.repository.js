const { User } = require('../models/user.model');

const create = (data) => User.create(data);
const findByEmail = (email, withPassword = false) => {
  const q = User.findOne({ email: String(email).toLowerCase() });
  return withPassword ? q.select('+password') : q;
};
const findById = (id) => User.findById(id);
const updateById = (id, data) => User.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });

async function list({ page, limit, search }) {
  const filter = search ? { $or: [{ name: search }, { email: search }] } : {};
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, total };
}

const countAdmins = () => User.countDocuments({ role: 'admin', isActive: true });

module.exports = { create, findByEmail, findById, updateById, list, countAdmins };
