const mongoose = require('mongoose');
const multer = require('multer');
const reimbursementService = require('../services/ReimbursementService');
const fileService = require('../services/FileService');
const Reimbursement = require('../models/Reimbursement');
const AuditLog = require('../models/AuditLog');
const cacheService = require('../services/CacheService');
const { createError } = require('../middleware/errorHandler');
const { CLAIM_STATUS } = require('../config/constants');

// Multer — store in memory, then push to GridFS
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

exports.upload = upload;

// ── Create draft ─────────────────────────────────────────────────────────────

exports.createClaim = async (req, res, next) => {
  try {
    const { type, amountClaimed, typeSpecificData } = req.body;
    const claim = await reimbursementService.createDraft(
      req.user._id,
      { type, amountClaimed: Number(amountClaimed), typeSpecificData },
    );

    // Write initial audit entry
    await AuditLog.create({
      reimbursementId: claim._id,
      actorId: req.user._id,
      actorRole: req.user.role,
      fromStatus: null,
      toStatus: CLAIM_STATUS.DRAFT,
    });

    res.status(201).json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};

// ── Update draft ─────────────────────────────────────────────────────────────

exports.updateClaim = async (req, res, next) => {
  try {
    const { id } = req.params;
    const claim = await reimbursementService.updateDraft(
      id,
      req.user._id,
      req.body,
    );
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};

// ── Submit ───────────────────────────────────────────────────────────────────

exports.submitClaim = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { id } = req.params;
    const claim = await reimbursementService.submitClaim(id, req.user._id, session);

    await AuditLog.create(
      [
        {
          reimbursementId: claim._id,
          actorId: req.user._id,
          actorRole: req.user.role,
          fromStatus: CLAIM_STATUS.DRAFT,
          toStatus: CLAIM_STATUS.SUBMITTED,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    res.json({ success: true, data: claim });
  } catch (err) {
    await session.abortTransaction();
    next(err);
  } finally {
    session.endSession();
  }
};

// ── Withdraw ──────────────────────────────────────────────────────────────────

exports.withdrawClaim = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { id } = req.params;
    const prevClaim = await Reimbursement.findById(id).lean();
    const claim = await reimbursementService.withdrawClaim(id, req.user._id, session);

    await AuditLog.create(
      [
        {
          reimbursementId: claim._id,
          actorId: req.user._id,
          actorRole: req.user.role,
          fromStatus: prevClaim.status,
          toStatus: CLAIM_STATUS.WITHDRAWN,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    await cacheService.invalidateOnTransition(id, req.user._id, req.user.managerId);

    res.json({ success: true, data: claim });
  } catch (err) {
    await session.abortTransaction();
    next(err);
  } finally {
    session.endSession();
  }
};

// ── List ─────────────────────────────────────────────────────────────────────

exports.listClaims = async (req, res, next) => {
  try {
    const { page, limit, type, status, dateFrom, dateTo } = req.query;
    const result = await reimbursementService.getEmployeeClaims(req.user._id, {
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      type,
      status,
      dateFrom,
      dateTo,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// ── Get single ───────────────────────────────────────────────────────────────

exports.getClaim = async (req, res, next) => {
  try {
    const cacheKey = cacheService.claimStatusKey(req.params.id);
    const cached = await cacheService.get(cacheKey);
    if (cached) return res.json({ success: true, data: cached, cached: true });

    const data = await reimbursementService.getClaimWithAudit(
      req.params.id,
      req.user,
    );
    await cacheService.setClaimStatus(req.params.id, data);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// ── Attachments ───────────────────────────────────────────────────────────────

exports.uploadAttachment = async (req, res, next) => {
  try {
    if (!req.file) throw createError(400, 'No file provided', 'BAD_REQUEST');

    const claim = await Reimbursement.findOne({
      _id: req.params.id,
      employeeId: req.user._id,
      status: CLAIM_STATUS.DRAFT,
    });
    if (!claim) throw createError(404, 'Draft claim not found', 'NOT_FOUND');

    const meta = await fileService.upload(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
    );

    claim.attachments.push(meta);
    await claim.save();

    res.status(201).json({ success: true, data: meta });
  } catch (err) {
    next(err);
  }
};

exports.downloadAttachment = async (req, res, next) => {
  try {
    const claim = await Reimbursement.findOne({
      'attachments.fileId': new mongoose.Types.ObjectId(req.params.fileId),
    }).lean();
    if (!claim) throw createError(404, 'Attachment not found', 'NOT_FOUND');

    fileService.assertCanAccess(req.user, claim);
    await fileService.stream(req.params.fileId, res);
  } catch (err) {
    next(err);
  }
};

exports.deleteAttachment = async (req, res, next) => {
  try {
    const claim = await Reimbursement.findOne({
      _id: req.params.id,
      employeeId: req.user._id,
      status: CLAIM_STATUS.DRAFT,
    });
    if (!claim) throw createError(404, 'Draft claim not found', 'NOT_FOUND');

    const fileId = req.params.fileId;
    const idx = claim.attachments.findIndex(
      (a) => a.fileId.toString() === fileId,
    );
    if (idx === -1) throw createError(404, 'Attachment not found', 'NOT_FOUND');

    claim.attachments.splice(idx, 1);
    await claim.save();
    await fileService.delete(fileId);

    res.json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};
