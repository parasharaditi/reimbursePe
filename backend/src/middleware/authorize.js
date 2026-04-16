const { createError } = require('./errorHandler');

/**
 * Returns middleware that allows only the specified roles.
 * Must be used AFTER authenticate.
 */
const authorize = (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return next(createError(401, 'Not authenticated', 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        createError(403, 'Insufficient permissions', 'FORBIDDEN'),
      );
    }
    next();
  };

module.exports = authorize;
