const ApiError = require('../utils/ApiError');

// checks body / params / query against zod schemas and keeps the cleaned values
module.exports = (schemas) => (req, _res, next) => {
  const errors = [];
  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key] ?? {});
    if (result.success) {
      req[key] = result.data;
    } else {
      for (const issue of result.error.issues) {
        errors.push({ in: key, field: issue.path.join('.') || key, message: issue.message });
      }
    }
  }
  if (errors.length) return next(ApiError.badRequest('Validation failed', errors));
  next();
};
