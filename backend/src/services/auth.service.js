const jwt = require('jsonwebtoken');
const config = require('../config/env');
const userRepo = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

async function signup({ name, email, password }) {
  const existing = await userRepo.findByEmail(email);
  if (existing) throw ApiError.conflict('An account with this email already exists');

  // new signups are always normal users, admins are made by other admins
  const user = await userRepo.create({ name, email, password, role: 'user' });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await userRepo.findByEmail(email, true);
  // same message for both cases so emails can't be guessed
  if (!user || !(await user.checkPassword(password))) throw ApiError.unauthorized('Wrong email or password');
  if (!user.isActive) throw ApiError.forbidden('Your account is disabled, contact an admin');

  user.lastLoginAt = new Date();
  await user.save();
  return { user, token: signToken(user) };
}

module.exports = { signup, login, signToken };
