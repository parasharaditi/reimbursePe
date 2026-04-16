const mongoose = require('mongoose');
const Reimbursement = require('../models/Reimbursement');
const AuditLog = require('../models/AuditLog');
const DisbursementRecord = require('../models/DisbursementRecord');
const User = require('../models/User');
const { CLAIM_STATUS, ROLES, REASON_MIN_LENGTH } = require('../config/constants');
const cacheService = require('./CacheService');
const notificationService = require('./NotificationService');
const { createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

class ApprovalService {
  // ── Shared transition helper ───────────────────────────────────────────────

  async transition({ claimId, expectedStatus, newStatus, actor, reason = '', session, extraUpdates = {} }) {
    const claim = await Reimbursement.findOne({
      _id: claimId,
      status: expectedStatus,
    }).session(session);

    if (!claim) {
      // Either not found or status already changed
      const exists = await Reimbursement.exists({ _id: claimId });
      if (!exists) throw createError(404, 'Claim not found', 'NOT_FOUND');
      throw createError(
        409,
        `Claim is not in ${expectedStatus} status`,
        'CONFLICT',
      );
    }

    // Atomic update with status guard
    const updated = await Reimbursement.findOneAndUpdate(
      { _id: claimId, status: expectedStatus },
      { status: newStatus, ...extraUpdates },
      { new: true, session },
    );

    if (!updated) {
      throw createError(409, 'Claim status changed concurrently', 'CONFLICT');
    }

    // Audit log (same session — atomic)
    await AuditLog.create(
      [
        {
          reimbursementId: claimId,
          actorId: actor._id,
          actorRole: actor.role,
          fromStatus: expectedStatus,
          toStatus: newStatus,
          reason,
        },
      ],
      { session },
    );

    return updated;
  }

  // ── Manager actions ────────────────────────────────────────────────────────

  async managerApprove(claimId, manager) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const claim = await Reimbursement.findById(claimId).populate('employeeId').session(session);
      if (!claim) throw createError(404, 'Claim not found', 'NOT_FOUND');

      // Self-approval prevention
      const employee = await User.findById(claim.employeeId).lean();
      if (
        employee?.managerId?.toString() !== manager._id.toString()
      ) {
        throw createError(
          403,
          'You are not the direct manager of this employee',
          'FORBIDDEN',
        );
      }
      if (claim.employeeId._id.toString() === manager._id.toString()) {
        throw createError(403, 'Cannot approve own claim', 'FORBIDDEN');
      }

      const updated = await this.transition({
        claimId,
        expectedStatus: CLAIM_STATUS.SUBMITTED,
        newStatus: CLAIM_STATUS.MANAGER_APPROVED,
        actor: manager,
        extraUpdates: {
          managerAction: {
            actorId: manager._id,
            decidedAt: new Date(),
            reason: '',
          },
        },
        session,
      });

      await session.commitTransaction();

      // Side effects (outside transaction)
      const emp = await User.findById(claim.employeeId).lean();
      await notificationService.notifyStatusChange({
        employee: emp,
        claim: updated,
        newStatus: CLAIM_STATUS.MANAGER_APPROVED,
      });
      await cacheService.invalidateOnTransition(
        claimId,
        emp._id,
        manager._id,
      );

      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  async managerReject(claimId, manager, reason) {
    if (!reason || reason.length < REASON_MIN_LENGTH) {
      throw createError(
        422,
        `Rejection reason must be at least ${REASON_MIN_LENGTH} characters`,
        'VALIDATION_ERROR',
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const claimCheck = await Reimbursement.findById(claimId).lean();
      if (!claimCheck) throw createError(404, 'Claim not found', 'NOT_FOUND');

      const employee = await User.findById(claimCheck.employeeId).lean();
      if (employee?.managerId?.toString() !== manager._id.toString()) {
        throw createError(403, 'You are not the direct manager of this employee', 'FORBIDDEN');
      }

      const updated = await this.transition({
        claimId,
        expectedStatus: CLAIM_STATUS.SUBMITTED,
        newStatus: CLAIM_STATUS.MANAGER_REJECTED,
        actor: manager,
        reason,
        extraUpdates: {
          managerAction: {
            actorId: manager._id,
            decidedAt: new Date(),
            reason,
          },
        },
        session,
      });

      await session.commitTransaction();

      const emp = await User.findById(claimCheck.employeeId).lean();
      await notificationService.notifyStatusChange({
        employee: emp,
        claim: updated,
        newStatus: CLAIM_STATUS.MANAGER_REJECTED,
        reason,
      });
      await cacheService.invalidateOnTransition(
        claimId,
        emp._id,
        manager._id,
      );
      await cacheService.invalidateAnnualLimit(
        claimCheck.type,
        emp._id.toString(),
        claimCheck.financialYear,
      );

      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  // ── Finance actions ────────────────────────────────────────────────────────

  async financeApprove(claimId, financeUser, amountApproved) {
    if (typeof amountApproved !== 'number' || amountApproved < 0) {
      throw createError(422, 'amountApproved must be a non-negative number', 'VALIDATION_ERROR');
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const claimCheck = await Reimbursement.findById(claimId).lean();
      if (!claimCheck) throw createError(404, 'Claim not found', 'NOT_FOUND');

      const updated = await this.transition({
        claimId,
        expectedStatus: CLAIM_STATUS.MANAGER_APPROVED,
        newStatus: CLAIM_STATUS.FINANCE_APPROVED,
        actor: financeUser,
        extraUpdates: {
          amountApproved,
          financeAction: {
            actorId: financeUser._id,
            decidedAt: new Date(),
            reason: '',
          },
        },
        session,
      });

      // Create disbursement record
      await DisbursementRecord.create(
        [
          {
            reimbursementId: claimId,
            employeeId: claimCheck.employeeId,
            amountApproved,
            processedBy: financeUser._id,
          },
        ],
        { session },
      );

      await session.commitTransaction();

      // Side effects
      const emp = await User.findById(claimCheck.employeeId).lean();
      const empMgr = emp?.managerId;
      await notificationService.notifyStatusChange({
        employee: emp,
        claim: updated,
        newStatus: CLAIM_STATUS.FINANCE_APPROVED,
      });
      await cacheService.invalidateOnTransition(claimId, emp._id, empMgr);

      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  async financeReject(claimId, financeUser, reason) {
    if (!reason || reason.length < REASON_MIN_LENGTH) {
      throw createError(
        422,
        `Rejection reason must be at least ${REASON_MIN_LENGTH} characters`,
        'VALIDATION_ERROR',
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const claimCheck = await Reimbursement.findById(claimId).lean();
      if (!claimCheck) throw createError(404, 'Claim not found', 'NOT_FOUND');

      const updated = await this.transition({
        claimId,
        expectedStatus: CLAIM_STATUS.MANAGER_APPROVED,
        newStatus: CLAIM_STATUS.FINANCE_REJECTED,
        actor: financeUser,
        reason,
        extraUpdates: {
          financeAction: {
            actorId: financeUser._id,
            decidedAt: new Date(),
            reason,
          },
        },
        session,
      });

      await session.commitTransaction();

      const emp = await User.findById(claimCheck.employeeId).lean();
      await notificationService.notifyStatusChange({
        employee: emp,
        claim: updated,
        newStatus: CLAIM_STATUS.FINANCE_REJECTED,
        reason,
      });
      await cacheService.invalidateOnTransition(claimId, emp._id, emp?.managerId);
      await cacheService.invalidateAnnualLimit(
        claimCheck.type,
        emp._id.toString(),
        claimCheck.financialYear,
      );

      return updated;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  // ── Manager queue ──────────────────────────────────────────────────────────

  async getManagerQueue(managerId, { page = 1, limit = 20 } = {}) {
    // Find employees under this manager
    const employees = await User.find({ managerId }).select('_id').lean();
    const employeeIds = employees.map((e) => e._id);

    const [data, total] = await Promise.all([
      Reimbursement.find({ employeeId: { $in: employeeIds } })
        .sort({ submittedAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('employeeId', 'name email department designation')
        .lean(),
      Reimbursement.countDocuments({ employeeId: { $in: employeeIds } }),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async getManagerPendingQueue(managerId, { page = 1, limit = 20 } = {}) {
    const employees = await User.find({ managerId }).select('_id').lean();
    const employeeIds = employees.map((e) => e._id);

    const [data, total] = await Promise.all([
      Reimbursement.find({
        employeeId: { $in: employeeIds },
        status: CLAIM_STATUS.SUBMITTED,
      })
        .sort({ submittedAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('employeeId', 'name email department designation')
        .lean(),
      Reimbursement.countDocuments({
        employeeId: { $in: employeeIds },
        status: CLAIM_STATUS.SUBMITTED,
      }),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  // ── Finance queue ──────────────────────────────────────────────────────────

  async getFinanceQueue({ page = 1, limit = 20 } = {}) {
    const [data, total] = await Promise.all([
      Reimbursement.find({ status: CLAIM_STATUS.MANAGER_APPROVED })
        .sort({ 'managerAction.decidedAt': 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('employeeId', 'name email department designation')
        .lean(),
      Reimbursement.countDocuments({ status: CLAIM_STATUS.MANAGER_APPROVED }),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }
}

module.exports = new ApprovalService();
