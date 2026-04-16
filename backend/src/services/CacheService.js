const { getRedisClient } = require('../config/redis');
const { CACHE_TTL } = require('../config/constants');
const logger = require('../utils/logger');

class CacheService {
  constructor() {
    this.redis = getRedisClient();
  }

  // ── Generic helpers ────────────────────────────────────────────────────────

  async get(key) {
    try {
      const val = await this.redis.get(key);
      return val ? JSON.parse(val) : null;
    } catch (err) {
      logger.warn(`Cache GET failed for ${key}: ${err.message}`);
      return null;
    }
  }

  async set(key, value, ttlSeconds) {
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      logger.warn(`Cache SET failed for ${key}: ${err.message}`);
    }
  }

  async del(...keys) {
    try {
      if (keys.length) await this.redis.del(...keys);
    } catch (err) {
      logger.warn(`Cache DEL failed: ${err.message}`);
    }
  }

  // ── Key builders ───────────────────────────────────────────────────────────

  claimStatusKey(reimbursementId) {
    return `claim:status:${reimbursementId}`;
  }

  dashboardEmployeeKey(userId) {
    return `dashboard:employee:${userId}`;
  }

  dashboardManagerKey(managerId) {
    return `dashboard:manager:${managerId}`;
  }

  dashboardFinanceKey() {
    return 'dashboard:finance';
  }

  annualLimitKey(type, userId, year) {
    return `annualLimit:${type}:${userId}:${year}`;
  }

  sessionKey(userId) {
    return `session:${userId}`;
  }

  // ── Domain-specific setters ────────────────────────────────────────────────

  async setClaimStatus(reimbursementId, statusData) {
    await this.set(
      this.claimStatusKey(reimbursementId),
      statusData,
      CACHE_TTL.CLAIM_STATUS,
    );
  }

  async setDashboardEmployee(userId, data) {
    await this.set(this.dashboardEmployeeKey(userId), data, CACHE_TTL.DASHBOARD);
  }

  async setDashboardManager(managerId, data) {
    await this.set(
      this.dashboardManagerKey(managerId),
      data,
      CACHE_TTL.DASHBOARD,
    );
  }

  async setDashboardFinance(data) {
    await this.set(this.dashboardFinanceKey(), data, CACHE_TTL.DASHBOARD);
  }

  async setAnnualLimit(type, userId, year, amount) {
    await this.set(
      this.annualLimitKey(type, userId, year),
      amount,
      CACHE_TTL.ANNUAL_LIMIT,
    );
  }

  async setSession(userId, tokenData) {
    await this.set(this.sessionKey(userId), tokenData, CACHE_TTL.SESSION);
  }

  // ── Invalidation on state transition ──────────────────────────────────────

  async invalidateOnTransition(reimbursementId, employeeId, managerId) {
    const keys = [
      this.claimStatusKey(reimbursementId),
      this.dashboardEmployeeKey(employeeId),
      this.dashboardFinanceKey(),
    ];
    if (managerId) keys.push(this.dashboardManagerKey(managerId));
    await this.del(...keys);
  }

  async invalidateAnnualLimit(type, userId, year) {
    await this.del(this.annualLimitKey(type, userId, year));
  }
}

module.exports = new CacheService();
