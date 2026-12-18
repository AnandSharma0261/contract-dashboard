const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

const make = (windowMin, max) =>
  rateLimit({
    windowMs: windowMin * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { success: false, error: { message: 'Too many requests, try again later' } },
  });

module.exports = {
  apiLimiter: make(15, 1000),
  // tighter limit on login/signup to slow down password guessing
  authLimiter: make(15, 30),
};
