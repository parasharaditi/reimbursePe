const logger = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`${req.method} ${req.path} — ${err.message}`, {
    stack: err.stack,
  });

  const statusCode = err.statusCode || err.status || 500;

  res.status(statusCode).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message:
        process.env.NODE_ENV === 'production' && statusCode === 500
          ? 'An unexpected error occurred'
          : err.message,
      details: err.details || null,
    },
  });
};

/**
 * Creates a typed application error.
 */
const createError = (statusCode, message, code = null, details = null) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code || String(statusCode);
  err.details = details;
  return err;
};

module.exports = { errorHandler, createError };
