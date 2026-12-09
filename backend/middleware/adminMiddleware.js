import Admin from '../models/Admin.js';
import { readAdminToken } from '../services/adminService.js';

// @desc    Requires a signed-in admin (admin panel); sets req.admin.
//          App users' tokens are refused.
export const protectAdmin = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Sign in to the admin panel' });
  }
  let adminId;
  try {
    adminId = readAdminToken(header.split(' ')[1]);
  } catch (error) {
    return res.status(401).json({ message: 'Your admin session has ended. Sign in again.' });
  }
  const admin = await Admin.findById(adminId).select('-password');
  if (!admin || !admin.active) {
    return res.status(401).json({ message: 'Your admin session has ended. Sign in again.' });
  }
  req.admin = admin;
  next();
};
