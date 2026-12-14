import mongoose from 'mongoose';
import { toClient } from './plugins/toClient.js';

// What an admin did in the panel, so every removal, suspension and decision
// can be traced to a person. Written by services/moderationService.js.
const adminActionSchema = mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    // remove | restore | suspend | unsuspend | delete_user | dismiss_report | reopen_report | verify_shop | reject_shop
    // | approve_referral | reject_referral
    action: { type: String, required: true },
    kind: { type: String, required: true },
    targetId: { type: String, required: true },
    // What it was, as the panel named it then ("Cycle for sale"), since the
    // thing itself may be gone.
    label: { type: String, default: '', maxlength: 160 },
    reason: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true },
);

adminActionSchema.index({ createdAt: -1 });

adminActionSchema.plugin(toClient);

const AdminAction = mongoose.model('AdminAction', adminActionSchema);

export default AdminAction;
