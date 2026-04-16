require('dotenv').config();
const express = require('express');
const cors = require('cors');
// Ensure DB + Redis are connected on every cold start (Vercel serverless)
const connectDB = require('./config/db');
const { getRedisClient } = require('./config/redis');
connectDB();
getRedisClient();
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const morgan = require('morgan');
const logger = require('./utils/logger');
const { errorHandler } = require('./middleware/errorHandler');
const authenticate = require('./middleware/authenticate');
const asyncHandler = require('./middleware/asyncHandler');

// Routes
const authRoutes = require('./routes/auth.routes');
const claimRoutes = require('./routes/claim.routes');
const managerRoutes = require('./routes/manager.routes');
const financeRoutes = require('./routes/finance.routes');
const dashboardController = require('./controllers/dashboard.controller');

// Attachment download — accessible to multiple roles
const claimController = require('./controllers/claim.controller');

const app = express();

// Security
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);

// Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logger
app.use(
  morgan('combined', {
    stream: { write: (message) => logger.info(message.trim()) },
  }),
);

// ── API Routes ────────────────────────────────────────────────────────────────

app.use('/api/auth', authRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/finance', financeRoutes);

// Dashboard — role-aware, any authenticated user
app.get(
  '/api/dashboard',
  authenticate,
  asyncHandler(dashboardController.getDashboard),
);

// File download — available to owner, manager, finance
app.get(
  '/api/attachments/:fileId',
  authenticate,
  asyncHandler(claimController.downloadAttachment),
);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: '404', message: 'Route not found', details: null },
  });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
