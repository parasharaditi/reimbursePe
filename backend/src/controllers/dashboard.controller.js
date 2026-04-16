const Reimbursement = require('../models/Reimbursement');
const User = require('../models/User');
const cacheService = require('../services/CacheService');
const { ROLES, CLAIM_STATUS } = require('../config/constants');
const { getFinancialYear } = require('../utils/financialYear');

exports.getDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const fy = getFinancialYear();

    if (user.role === ROLES.EMPLOYEE) {
      const cacheKey = cacheService.dashboardEmployeeKey(user._id.toString());
      const cached = await cacheService.get(cacheKey);
      if (cached) return res.json({ success: true, data: cached, cached: true });

      const pipeline = [
        { $match: { employeeId: user._id, financialYear: fy } },
        { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$amountClaimed' } } },
      ];
      const raw = await Reimbursement.aggregate(pipeline);

      const stats = {};
      for (const s of Object.values(CLAIM_STATUS)) {
        stats[s] = { count: 0, total: 0 };
      }
      for (const r of raw) {
        stats[r._id] = { count: r.count, total: r.total };
      }

      const data = { role: ROLES.EMPLOYEE, financialYear: fy, stats };
      await cacheService.setDashboardEmployee(user._id.toString(), data);
      return res.json({ success: true, data });
    }

    if (user.role === ROLES.MANAGER) {
      const cacheKey = cacheService.dashboardManagerKey(user._id.toString());
      const cached = await cacheService.get(cacheKey);
      if (cached) return res.json({ success: true, data: cached, cached: true });

      const employees = await User.find({ managerId: user._id }).select('_id').lean();
      const employeeIds = employees.map((e) => e._id);

      const [pendingCount, recentActivity] = await Promise.all([
        Reimbursement.countDocuments({
          employeeId: { $in: employeeIds },
          status: CLAIM_STATUS.SUBMITTED,
        }),
        Reimbursement.find({ employeeId: { $in: employeeIds } })
          .sort({ updatedAt: -1 })
          .limit(10)
          .populate('employeeId', 'name')
          .lean(),
      ]);

      const data = {
        role: ROLES.MANAGER,
        financialYear: fy,
        pendingCount,
        recentActivity,
      };
      await cacheService.setDashboardManager(user._id.toString(), data);
      return res.json({ success: true, data });
    }

    if (user.role === ROLES.FINANCE) {
      const cached = await cacheService.get(cacheService.dashboardFinanceKey());
      if (cached) return res.json({ success: true, data: cached, cached: true });

      const [pendingCount, settledAgg] = await Promise.all([
        Reimbursement.countDocuments({ status: CLAIM_STATUS.MANAGER_APPROVED }),
        Reimbursement.aggregate([
          {
            $match: {
              status: CLAIM_STATUS.FINANCE_APPROVED,
              financialYear: fy,
            },
          },
          {
            $group: {
              _id: null,
              totalSettled: { $sum: '$amountApproved' },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const data = {
        role: ROLES.FINANCE,
        financialYear: fy,
        pendingCount,
        totalSettled: settledAgg[0]?.totalSettled || 0,
        settledCount: settledAgg[0]?.count || 0,
      };
      await cacheService.setDashboardFinance(data);
      return res.json({ success: true, data });
    }

    res.json({ success: true, data: {} });
  } catch (err) {
    next(err);
  }
};
