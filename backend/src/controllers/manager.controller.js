const approvalService = require('../services/ApprovalService');
const cacheService = require('../services/CacheService');

exports.getQueue = async (req, res, next) => {
  try {
    const { page, limit, pending } = req.query;

    let result;
    if (pending === 'true') {
      result = await approvalService.getManagerPendingQueue(req.user._id, {
        page: Number(page) || 1,
        limit: Number(limit) || 20,
      });
    } else {
      result = await approvalService.getManagerQueue(req.user._id, {
        page: Number(page) || 1,
        limit: Number(limit) || 20,
      });
    }

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.approve = async (req, res, next) => {
  try {
    const claim = await approvalService.managerApprove(
      req.params.id,
      req.user,
    );
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};

exports.reject = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const claim = await approvalService.managerReject(
      req.params.id,
      req.user,
      reason,
    );
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};
