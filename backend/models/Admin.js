import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { toClient } from './plugins/toClient.js';

// A person who signs in to the admin panel. Separate from app users: an app
// account can never act as an admin. Create one with `npm run create-admin`.
const adminSchema = mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    password: { type: String, required: true, minlength: 10 },
    active: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

adminSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

adminSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(String(entered || ''), this.password);
};

adminSchema.plugin(toClient, { hidden: ['password'] });

const Admin = mongoose.model('Admin', adminSchema);

export default Admin;
