const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const logger = require('../config/logger');
const config = require('../config/env');

const notFound = (req, _res, next) => next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

function errorHandler(err, req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation failed', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid ${err.path}`);
  } else if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`${field} already exists`);
  } else if (err?.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Invalid JSON body');
  } else if (err?.type === 'entity.too.large') {
    error = new ApiError(413, 'Request body is too large');
  } else if (!(err instanceof ApiError)) {
    error = new ApiError(500, 'Something went wrong');
  }

  if (error.statusCode >= 500) {
    (req.log || logger).error({ err }, 'Unhandled error');
  }

  const body = { success: false, error: { message: error.message } };
  if (error.details) body.error.details = error.details;
  if (!config.isProd && error.statusCode >= 500) body.error.stack = err.stack;
  if (req.id) body.error.requestId = req.id;

  res.status(error.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
