const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { createError } = require('./errorHandler');
const asyncHandler = require('./asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError(401, 'No access token provided', 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw createError(401, 'Access token expired', 'TOKEN_EXPIRED');
    }
    throw createError(401, 'Invalid access token', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub).lean();
  if (!user) {
    throw createError(401, 'User not found', 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});

module.exports = authenticate;
