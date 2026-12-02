export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function notFoundHandler(_req, _res, next) {
  next(new AppError("Route not found", 404));
}

export function errorHandler(error, _req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = statusCode >= 500 ? "Internal server error" : error.message;

  if (error.name === "ValidationError") {
    statusCode = 400;
    message = error.message;
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier";
  } else if (error.code === 11000) {
    statusCode = 409;
    message = "A user with that email already exists";
  } else if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body must contain valid JSON";
  } else if (error.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  } else if (error.name === "MulterError") {
    statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Attachment must be 5 MB or smaller"
        : "Invalid attachment upload";
  }

  if (statusCode >= 500) console.error(error);
  res.status(statusCode).json({ error: message });
}
