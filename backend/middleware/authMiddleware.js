import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isAdminToken } from '../services/adminService.js';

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
  req.user = user;
  next();
};

// @desc    Browse endpoints work for guests too. Sets req.user when a valid
//          token is sent, and ignores a missing or expired one.
export const optionalAuth = async (req, res, next) => {
  try {
    req.user = await userFromRequest(req);
  } catch (error) {
    req.user = null;
  }
  next();
};
