const { Router } = require('express');
const claimController = require('../controllers/claim.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { submitRateLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../middleware/asyncHandler');
const { ROLES } = require('../config/constants');

const router = Router();

// All claim routes require authentication
router.use(authenticate);
router.use(authorize(ROLES.EMPLOYEE));

router.post('/', asyncHandler(claimController.createClaim));
router.patch('/:id', asyncHandler(claimController.updateClaim));
router.post('/:id/submit', submitRateLimiter, asyncHandler(claimController.submitClaim));
router.post('/:id/withdraw', asyncHandler(claimController.withdrawClaim));
router.get('/', asyncHandler(claimController.listClaims));
router.get('/:id', asyncHandler(claimController.getClaim));

// Attachments
router.post(
  '/:id/attachments',
  claimController.upload.single('file'),
  asyncHandler(claimController.uploadAttachment),
);
router.delete(
  '/:id/attachments/:fileId',
  asyncHandler(claimController.deleteAttachment),
);

module.exports = router;
