const mongoose = require('mongoose');
const { z } = require('zod');
const Reimbursement = require('../models/Reimbursement');
const User = require('../models/User');
const {
  CLAIM_TYPES,
  CLAIM_STATUS,
  ANNUAL_LIMITS,
  LTA_MODES,
  SDA_CATEGORIES,
  IA_CATEGORIES,
} = require('../config/constants');
const { getFinancialYear, getFYBounds } = require('../utils/financialYear');
const cacheService = require('./CacheService');
const { createError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

// ── Type-specific Zod schemas ──────────────────────────────────────────────

const ltaSchema = z.object({
  travelFrom: z.coerce.date().refine((d) => d < new Date(), {
    message: 'Travel from date must be in the past',
  }),
  travelTo: z.coerce.date().refine((d) => d < new Date(), {
    message: 'Travel to date must be in the past',
  }),
  modeOfTravel: z.enum(LTA_MODES),
  originCity: z.string().min(1),
  destinationCity: z.string().min(1),
});

const sdaSchema = z.object({
  courseName: z.string().min(1),
  trainingProvider: z.string().min(1),
  startDate: z.coerce.date(),
  completionDate: z.coerce.date().refine((d) => d < new Date(), {
    message: 'Completion date must be in the past',
  }),
  category: z.enum(SDA_CATEGORIES),
});

const iaSchema = z.object({
  itemPurchased: z.string().max(120),
  category: z.enum(IA_CATEGORIES),
  purchaseDate: z.coerce.date().refine(
    (d) => {
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      return d >= ninetyDaysAgo && d <= new Date();
    },
    { message: 'Purchase date must be within the last 90 days' },
  ),
});

const TYPE_SCHEMAS = {
  [CLAIM_TYPES.LTA]: ltaSchema,
  [CLAIM_TYPES.SDA]: sdaSchema,
  [CLAIM_TYPES.IA]: iaSchema,
};

class ReimbursementService {
  // ── Helpers ────────────────────────────────────────────────────────────────

  validateTypeData(type, data) {
    const schema = TYPE_SCHEMAS[type];
    if (!schema) throw createError(400, `Unknown claim type: ${type}`, 'BAD_REQUEST');
    const result = schema.safeParse(data);
    if (!result.success) {
      throw createError(422, 'Invalid type-specific data', 'VALIDATION_ERROR', {
        issues: result.error.errors,
      });
    }
    return result.data;
  }

  async getAnnualUsage(employeeId, type, financialYear) {
    const cacheKey = cacheService.annualLimitKey(type, employeeId, financialYear);
    const cached = await cacheService.get(cacheKey);
    if (cached !== null) return cached;

    const bounds = getFYBounds(financialYear);
    const result = await Reimbursement.aggregate([
      {
        $match: {
          employeeId: new mongoose.Types.ObjectId(employeeId),
          type,
          financialYear,
          status: {
            $nin: [
              CLAIM_STATUS.MANAGER_REJECTED,
              CLAIM_STATUS.FINANCE_REJECTED,
              CLAIM_STATUS.WITHDRAWN,
            ],
          },
        },
      },
      { $group: { _id: null, total: { $sum: '$amountClaimed' } } },
    ]);

    const total = result[0]?.total || 0;
    await cacheService.setAnnualLimit(type, employeeId, financialYear, total);
    return total;
  }

  async assertAnnualLimitNotExceeded(employeeId, type, financialYear, amountClaimed) {
    const used = await this.getAnnualUsage(employeeId, type, financialYear);
    const limit = ANNUAL_LIMITS[type];
    if (used + amountClaimed > limit) {
      throw createError(
        422,
        `Annual limit of ₹${limit.toLocaleString('en-IN')} for ${type} exceeded. Used: ₹${used.toLocaleString('en-IN')}`,
        'ANNUAL_LIMIT_EXCEEDED',
      );
    }
  }

  async assertLtaFrequency(employeeId, financialYear) {
    const count = await Reimbursement.countDocuments({
      employeeId,
      type: CLAIM_TYPES.LTA,
      financialYear,
      status: {
        $nin: [
          CLAIM_STATUS.MANAGER_REJECTED,
          CLAIM_STATUS.FINANCE_REJECTED,
          CLAIM_STATUS.WITHDRAWN,
        ],
      },
    });
    if (count >= 2) {
      throw createError(
        422,
        'LTA can be claimed at most twice per financial year',
        'LTA_LIMIT_EXCEEDED',
      );
    }
  }

  async assertNoDuplicateIA(employeeId, financialYear, category) {
    const existing = await Reimbursement.findOne({
      employeeId,
      type: CLAIM_TYPES.IA,
      financialYear,
      'typeSpecificData.category': category,
      status: {
        $nin: [
          CLAIM_STATUS.MANAGER_REJECTED,
          CLAIM_STATUS.FINANCE_REJECTED,
          CLAIM_STATUS.WITHDRAWN,
        ],
      },
    });
    if (existing) {
      throw createError(
        422,
        `An active IA claim for category "${category}" already exists for this financial year`,
        'DUPLICATE_IA_CLAIM',
      );
    }
  }

  // ── CRUD ───────────────────────────────────────────────────────────────────

  async createDraft(employeeId, { type, amountClaimed, typeSpecificData }) {
    const financialYear = getFinancialYear();
    const validatedData = this.validateTypeData(type, typeSpecificData);

    const claim = await Reimbursement.create({
      employeeId,
      type,
      amountClaimed,
      financialYear,
      typeSpecificData: validatedData,
      status: CLAIM_STATUS.DRAFT,
    });

    return claim;
  }

  async updateDraft(claimId, employeeId, updates) {
    const claim = await Reimbursement.findOne({
      _id: claimId,
      employeeId,
      status: CLAIM_STATUS.DRAFT,
    });
    if (!claim) {
      throw createError(404, 'Draft claim not found', 'NOT_FOUND');
    }

    if (updates.typeSpecificData) {
      updates.typeSpecificData = this.validateTypeData(
        claim.type,
        updates.typeSpecificData,
      );
    }

    Object.assign(claim, updates);
    await claim.save();
    return claim;
  }

  async submitClaim(claimId, employeeId, session) {
    const claim = await Reimbursement.findOne({
      _id: claimId,
      employeeId,
    }).session(session);

    if (!claim) throw createError(404, 'Claim not found', 'NOT_FOUND');
    if (claim.status !== CLAIM_STATUS.DRAFT) {
      throw createError(409, 'Only DRAFT claims can be submitted', 'CONFLICT');
    }

    // Business rule checks
    if (claim.type === CLAIM_TYPES.LTA) {
      await this.assertLtaFrequency(employeeId, claim.financialYear);
    }
    if (claim.type === CLAIM_TYPES.IA) {
      await this.assertNoDuplicateIA(
        employeeId,
        claim.financialYear,
        claim.typeSpecificData.category,
      );
    }
    if (claim.type === CLAIM_TYPES.SDA) {
      if (!claim.attachments.length) {
        throw createError(
          422,
          'SDA requires a certificate document to be uploaded before submission',
          'MISSING_ATTACHMENT',
        );
      }
    }
    if (claim.type === CLAIM_TYPES.IA) {
      if (!claim.attachments.length) {
        throw createError(
          422,
          'IA requires an invoice to be uploaded before submission',
          'MISSING_ATTACHMENT',
        );
      }
    }

    await this.assertAnnualLimitNotExceeded(
      employeeId,
      claim.type,
      claim.financialYear,
      claim.amountClaimed,
    );

    const updated = await Reimbursement.findOneAndUpdate(
      { _id: claimId, status: CLAIM_STATUS.DRAFT },
      { status: CLAIM_STATUS.SUBMITTED, submittedAt: new Date() },
      { new: true, session },
    );

    if (!updated) {
      throw createError(409, 'Claim status changed concurrently', 'CONFLICT');
    }

    // Invalidate annual limit cache
    await cacheService.invalidateAnnualLimit(
      claim.type,
      employeeId,
      claim.financialYear,
    );

    return updated;
  }

  async withdrawClaim(claimId, employeeId, session) {
    const claim = await Reimbursement.findOne({
      _id: claimId,
      employeeId,
    }).session(session);

    if (!claim) throw createError(404, 'Claim not found', 'NOT_FOUND');

    const withdrawable = [CLAIM_STATUS.DRAFT, CLAIM_STATUS.SUBMITTED];
    if (!withdrawable.includes(claim.status)) {
      throw createError(
        422,
        'Only DRAFT or SUBMITTED claims can be withdrawn',
        'INVALID_TRANSITION',
      );
    }

    const updated = await Reimbursement.findOneAndUpdate(
      { _id: claimId, status: claim.status },
      { status: CLAIM_STATUS.WITHDRAWN },
      { new: true, session },
    );

    if (!updated) {
      throw createError(409, 'Claim status changed concurrently', 'CONFLICT');
    }
    return updated;
  }

  async getEmployeeClaims(employeeId, { page = 1, limit = 20, type, status, dateFrom, dateTo } = {}) {
    const filter = { employeeId };
    if (type) filter.type = type;
    if (status) filter.status = status;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      Reimbursement.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Reimbursement.countDocuments(filter),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async getClaimWithAudit(claimId, user) {
    const claim = await Reimbursement.findById(claimId).lean();
    if (!claim) throw createError(404, 'Claim not found', 'NOT_FOUND');

    const AuditLog = require('../models/AuditLog');
    const audit = await AuditLog.find({ reimbursementId: claimId })
      .sort({ timestamp: 1 })
      .populate('actorId', 'name email role')
      .lean();

    return { ...claim, auditTrail: audit };
  }
}

module.exports = new ReimbursementService();
