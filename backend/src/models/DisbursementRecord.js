const mongoose = require('mongoose');

const disbursementSchema = new mongoose.Schema(
  {
    reimbursementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Reimbursement',
      required: true,
      unique: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountApproved: { type: Number, required: true, min: 0 },
    disbursedAt: { type: Date, default: Date.now, immutable: true },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { versionKey: false },
);

const DisbursementRecord = mongoose.model(
  'DisbursementRecord',
  disbursementSchema,
);
module.exports = DisbursementRecord;
