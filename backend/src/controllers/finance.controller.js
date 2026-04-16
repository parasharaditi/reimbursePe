const { Parser } = require('@json2csv/plainjs');
const approvalService = require('../services/ApprovalService');
const Reimbursement = require('../models/Reimbursement');
const DisbursementRecord = require('../models/DisbursementRecord');
const User = require('../models/User');
const { CLAIM_STATUS, CLAIM_TYPES } = require('../config/constants');
const { getFinancialYear } = require('../utils/financialYear');

exports.getQueue = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const result = await approvalService.getFinanceQueue({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.approve = async (req, res, next) => {
  try {
    const amountApproved = Number(req.body.amountApproved);
    const claim = await approvalService.financeApprove(
      req.params.id,
      req.user,
      amountApproved,
    );
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};

exports.reject = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const claim = await approvalService.financeReject(
      req.params.id,
      req.user,
      reason,
    );
    res.json({ success: true, data: claim });
  } catch (err) {
    next(err);
  }
};

exports.getReports = async (req, res, next) => {
  try {
    const fy = req.query.financialYear || getFinancialYear();
    const { department } = req.query;

    // Build employee filter
    let employeeIds;
    if (department) {
      const employees = await User.find({ department }).select('_id').lean();
      employeeIds = employees.map((e) => e._id);
    }

    const matchStage = { financialYear: fy };
    if (employeeIds) matchStage.employeeId = { $in: employeeIds };

    const [byType, byStatus, settledOverTime] = await Promise.all([
      Reimbursement.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            totalClaimed: { $sum: '$amountClaimed' },
            totalApproved: {
              $sum: { $ifNull: ['$amountApproved', 0] },
            },
          },
        },
      ]),
      Reimbursement.aggregate([
        { $match: matchStage },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Reimbursement.aggregate([
        {
          $match: {
            ...matchStage,
            status: CLAIM_STATUS.FINANCE_APPROVED,
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m',
                date: '$financeAction.decidedAt',
              },
            },
            totalApproved: { $sum: '$amountApproved' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.json({
      success: true,
      data: { byType, byStatus, settledOverTime, financialYear: fy },
    });
  } catch (err) {
    next(err);
  }
};

exports.exportCSV = async (req, res, next) => {
  try {
    const fy = req.query.financialYear || getFinancialYear();

    const claims = await Reimbursement.find({ financialYear: fy })
      .populate('employeeId', 'name email department designation')
      .lean();

    const rows = claims.map((c) => ({
      id: c._id.toString(),
      employee: c.employeeId?.name || '',
      email: c.employeeId?.email || '',
      department: c.employeeId?.department || '',
      type: c.type,
      status: c.status,
      amountClaimed: c.amountClaimed,
      amountApproved: c.amountApproved ?? '',
      financialYear: c.financialYear,
      submittedAt: c.submittedAt ? c.submittedAt.toISOString() : '',
      createdAt: c.createdAt.toISOString(),
    }));

    const parser = new Parser();
    const csv = parser.parse(rows);

    res.set('Content-Type', 'text/csv');
    res.set(
      'Content-Disposition',
      `attachment; filename="reimbursements_${fy}.csv"`,
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
};
