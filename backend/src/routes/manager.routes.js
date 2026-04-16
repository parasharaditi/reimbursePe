const { Router } = require('express');
const managerController = require('../controllers/manager.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const asyncHandler = require('../middleware/asyncHandler');
const { ROLES } = require('../config/constants');

const router = Router();

router.use(authenticate);
router.use(authorize(ROLES.MANAGER));

router.get('/claims', asyncHandler(managerController.getQueue));
router.post('/claims/:id/approve', asyncHandler(managerController.approve));
router.post('/claims/:id/reject', asyncHandler(managerController.reject));

module.exports = router;
