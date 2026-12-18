const authService = require('../services/auth.service');
const config = require('../config/env');
const { COOKIE_NAME } = require('../middlewares/auth');

const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.cookieSecure,
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
};

const sendAuth = (res, status, { user, token }) => {
  res.cookie(COOKIE_NAME, token, cookieOptions);
  // token also sent back for api clients like postman / swagger
  res.status(status).json({ success: true, data: { user, token } });
};

exports.signup = async (req, res) => sendAuth(res, 201, await authService.signup(req.body));

exports.login = async (req, res) => sendAuth(res, 200, await authService.login(req.body));

exports.logout = async (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined });
  res.status(204).end();
};

exports.me = async (req, res) => res.json({ success: true, data: { user: req.user } });
