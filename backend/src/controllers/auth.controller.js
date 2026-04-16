const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const cacheService = require('../services/CacheService');
const { createError } = require('../middleware/errorHandler');
const { ROLES } = require('../config/constants');

const signTokens = (userId) => {
  const accessToken = jwt.sign(
    { sub: userId },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' },
  );
  const refreshToken = jwt.sign(
    { sub: userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' },
  );
  return { accessToken, refreshToken };
};

const setRefreshCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/auth',
  });
};

// ── Register ────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(Object.values(ROLES)),
  managerId: z.string().optional(),
  department: z.string().optional(),
  designation: z.string().optional(),
});

exports.register = async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) throw createError(409, 'Email already registered', 'CONFLICT');

    const passwordHash = await User.hashPassword(data.password);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      managerId: data.managerId || null,
      department: data.department,
      designation: data.designation,
    });

    const { accessToken, refreshToken } = signTokens(user._id.toString());
    await cacheService.setSession(user._id.toString(), { refreshToken });
    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          designation: user.designation,
          managerId: user.managerId,
        },
        accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── Login ────────────────────────────────────────────────────────────────────

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      throw createError(422, 'Email and password required', 'VALIDATION_ERROR');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) throw createError(401, 'Invalid credentials', 'UNAUTHORIZED');

    const valid = await user.comparePassword(password);
    if (!valid) throw createError(401, 'Invalid credentials', 'UNAUTHORIZED');

    const { accessToken, refreshToken } = signTokens(user._id.toString());
    await cacheService.setSession(user._id.toString(), { refreshToken });
    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          designation: user.designation,
          managerId: user.managerId,
        },
        accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── Refresh ──────────────────────────────────────────────────────────────────

exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) throw createError(401, 'No refresh token', 'UNAUTHORIZED');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch {
      throw createError(401, 'Invalid or expired refresh token', 'UNAUTHORIZED');
    }

    const userId = payload.sub;
    const stored = await cacheService.get(cacheService.sessionKey(userId));
    if (!stored || stored.refreshToken !== token) {
      throw createError(401, 'Refresh token revoked', 'UNAUTHORIZED');
    }

    const { accessToken, refreshToken: newRefreshToken } = signTokens(userId);
    await cacheService.setSession(userId, { refreshToken: newRefreshToken });
    setRefreshCookie(res, newRefreshToken);

    res.json({ success: true, data: { accessToken } });
  } catch (err) {
    next(err);
  }
};

// ── Logout ───────────────────────────────────────────────────────────────────

exports.logout = async (req, res, next) => {
  try {
    const userId = req.user?._id?.toString();
    if (userId) {
      await cacheService.del(cacheService.sessionKey(userId));
    }
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
