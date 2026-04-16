const mongoose = require('mongoose');
const { CLAIM_STATUS, ROLES } = require('../config/constants');

const auditLogSchema = new mongoose.Schema(
  {
    reimbursementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Reimbursement',
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorRole: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    fromStatus: {
      type: String,
      enum: [...Object.values(CLAIM_STATUS), null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: Object.values(CLAIM_STATUS),
      required: true,
    },
    reason: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);

// Immutable — no updates allowed
auditLogSchema.pre('save', function (next) {
  if (!this.isNew) {
    return next(new Error('AuditLog entries are immutable'));
  }
  next();
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
module.exports = AuditLog;
