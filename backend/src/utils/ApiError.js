class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(msg = 'Bad request', details) {
    return new ApiError(400, msg, details);
  }
  static unauthorized(msg = 'Not logged in') {
    return new ApiError(401, msg);
  }
  static forbidden(msg = 'You are not allowed to do this') {
    return new ApiError(403, msg);
  }
  static notFound(msg = 'Not found') {
    return new ApiError(404, msg);
  }
  static conflict(msg = 'Conflict', details) {
    return new ApiError(409, msg, details);
  }
  static unprocessable(msg, details) {
    return new ApiError(422, msg, details);
  }
}

module.exports = ApiError;
