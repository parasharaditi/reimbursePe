const { createError } = require('./errorHandler');

/**
 * Middleware factory — validates req.body against a Zod schema.
 * Attaches the parsed (coerced) data back to req.body.
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return next(
      createError(422, 'Validation failed', 'VALIDATION_ERROR', details),
    );
  }
  req.body = result.data;
  next();
};

module.exports = validate;
