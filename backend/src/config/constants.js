exports.ROLES = Object.freeze({
  EMPLOYEE: 'employee',
  MANAGER: 'manager',
  FINANCE: 'finance',
});

exports.CLAIM_TYPES = Object.freeze({
  LTA: 'LTA',
  SDA: 'SDA',
  IA: 'IA',
});

exports.CLAIM_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  MANAGER_APPROVED: 'MANAGER_APPROVED',
  MANAGER_REJECTED: 'MANAGER_REJECTED',
  FINANCE_APPROVED: 'FINANCE_APPROVED',
  FINANCE_REJECTED: 'FINANCE_REJECTED',
  WITHDRAWN: 'WITHDRAWN',
});

exports.ANNUAL_LIMITS = Object.freeze({
  LTA: 150000,
  SDA: 50000,
  IA: 75000,
});

exports.LTA_MODES = Object.freeze(['Air', 'Rail', 'Road']);

exports.SDA_CATEGORIES = Object.freeze([
  'Online Course',
  'Certification Exam',
  'Conference',
  'Workshop',
]);

exports.IA_CATEGORIES = Object.freeze([
  'Laptop',
  'Monitor',
  'Peripherals',
  'Internet',
  'Furniture',
  'Other',
]);

exports.ALLOWED_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

exports.MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

exports.CACHE_TTL = Object.freeze({
  SESSION: 15 * 60,
  CLAIM_STATUS: 5 * 60,
  DASHBOARD: 2 * 60,
  ANNUAL_LIMIT: 24 * 60 * 60,
  RATE_LIMIT: 60,
});

exports.RATE_LIMIT = Object.freeze({
  SUBMIT_MAX: 5,
});

exports.REASON_MIN_LENGTH = 20;
