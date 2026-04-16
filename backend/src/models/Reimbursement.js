const mongoose = require('mongoose');
const {
  CLAIM_TYPES,
  CLAIM_STATUS,
  LTA_MODES,
  SDA_CATEGORIES,
  IA_CATEGORIES,
} = require('../config/constants');

const attachmentSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    filename: { type: String, required: true },
    mimetype: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const actionSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: { type: Date },
    reason: { type: String, default: '' },
  },
  { _id: false },
);

const reimbursementSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(CLAIM_TYPES),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(CLAIM_STATUS),
      default: CLAIM_STATUS.DRAFT,
      index: true,
    },
    amountClaimed: { type: Number, required: true, min: 0 },
    amountApproved: { type: Number, default: null },
    financialYear: { type: String, required: true, index: true },

    // Flexible storage for type-specific data; validated at service layer
    typeSpecificData: { type: mongoose.Schema.Types.Mixed, default: {} },

    attachments: { type: [attachmentSchema], default: [] },

    managerAction: { type: actionSchema, default: {} },
    financeAction: { type: actionSchema, default: {} },

    submittedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Compound indexes for frequent queries
reimbursementSchema.index({ employeeId: 1, type: 1, financialYear: 1 });
reimbursementSchema.index({ status: 1, financialYear: 1 });

const Reimbursement = mongoose.model('Reimbursement', reimbursementSchema);
module.exports = Reimbursement;
