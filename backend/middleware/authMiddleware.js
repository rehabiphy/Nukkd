import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isAdminToken } from '../services/adminService.js';
import { SUSPENDED_MESSAGE } from '../services/userService.js';

const userFromRequest = async (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key_12345');
  // Admin panel tokens are signed with the same secret; they are not app sign-ins.
  if (isAdminToken(decoded)) {
    throw new Error('Admin token');
  }
  return User.findById(decoded.id).select('-password -otp -otpExpires');
};

// @desc    Requires a signed-in user; sets req.user.
export const protect = async (req, res, next) => {
  let user;
  try {
    user = await userFromRequest(req);
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
  if (!user) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
  // A suspended account is signed out by the app (it signs out on any 401).
  if (user.suspendedAt) {
    return res.status(401).json({ message: SUSPENDED_MESSAGE, suspended: true });
  }
  req.user = user;
  next();
};

// @desc    Browse endpoints work for guests too. Sets req.user when a valid
//          token is sent, and ignores a missing or expired one.
export const optionalAuth = async (req, res, next) => {
  try {
    const user = await userFromRequest(req);
    // A suspended account browses as a guest.
    req.user = user?.suspendedAt ? null : user;
  } catch (error) {
    req.user = null;
  }
  next();
};
