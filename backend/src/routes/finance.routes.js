const { Router } = require('express');
const financeController = require('../controllers/finance.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const asyncHandler = require('../middleware/asyncHandler');
const { ROLES } = require('../config/constants');

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.FINANCE));

router.get('/claims', asyncHandler(financeController.getQueue));
router.post('/claims/:id/approve', asyncHandler(financeController.approve));
router.post('/claims/:id/reject', asyncHandler(financeController.reject));
router.get('/reports', asyncHandler(financeController.getReports));
router.get('/export', asyncHandler(financeController.exportCSV));

module.exports = router;
