import mongoose from 'mongoose';
import { REPORT_ACTIONS, REPORT_REASONS, REPORT_STATUSES, REPORT_TARGET_TYPES } from '../config/catalog.js';
import { toClient } from './plugins/toClient.js';

// A report sent from any "Report" menu. Reviewed by moderators.
const reportSchema = mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: REPORT_TARGET_TYPES, required: true },
    targetId: { type: String, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: [true, 'Choose a reason'] },
    details: { type: String, trim: true, maxlength: [500, 'Keep the details under 500 characters'], default: '' },
    status: { type: String, enum: REPORT_STATUSES, default: 'open' },
    // Set when an admin resolves it (admin panel > Reports).
    action: { type: String, enum: [...REPORT_ACTIONS, null], default: null },
    adminNote: { type: String, trim: true, maxlength: 300, default: '' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, targetId: 1, status: 1 });
reportSchema.plugin(toClient);

const Report = mongoose.model('Report', reportSchema);

export default Report;
