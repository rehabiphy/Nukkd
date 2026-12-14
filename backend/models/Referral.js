import mongoose from 'mongoose';
import { REFERRAL_STATUSES } from '../config/catalog.js';
import { toClient } from './plugins/toClient.js';

// One person who joined Nukkd with someone's invite code (Refer & Grow).
// Made when the new account is verified; see services/referralService.js.
const referralSchema = mongoose.Schema(
  {
    referrerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // A person is referred by one person only.
    referredId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    code: { type: String, required: true },
    status: { type: String, enum: REFERRAL_STATUSES, default: 'pending' },
    // When the new member completed their profile and did something on Nukkd.
    qualifiedAt: { type: Date, default: null },
    // When it started to count: badges and the month's leaderboard use this.
    successfulAt: { type: Date, default: null },
    // Why it was held for an admin to check.
    holdReason: { type: String, default: '', maxlength: 200 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true },
);

referralSchema.index({ referrerId: 1, status: 1 });
referralSchema.index({ status: 1, successfulAt: -1 });
referralSchema.index({ status: 1, createdAt: 1 });

referralSchema.plugin(toClient);

const Referral = mongoose.model('Referral', referralSchema);

export default Referral;
