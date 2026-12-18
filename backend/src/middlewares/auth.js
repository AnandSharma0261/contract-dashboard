const jwt = require('jsonwebtoken');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const userRepo = require('../repositories/user.repository');

const COOKIE_NAME = 'token';

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[COOKIE_NAME];
}

async function userFromToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await userRepo.findById(payload.sub);
    if (!user || !user.isActive) return null;
    return user;
  } catch {
    return null;
  }
}

async function requireAuth(req, _res, next) {
  try {
    const user = await userFromToken(readToken(req));
    if (!user) return next(ApiError.unauthorized('Please log in again'));
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };

module.exports = { requireAuth, requireRole, userFromToken, readToken, COOKIE_NAME };
