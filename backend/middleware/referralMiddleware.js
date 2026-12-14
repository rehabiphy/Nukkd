import { checkReferral } from '../services/referralService.js';

// After a member who joined with an invite code posts, comments, lists,
// hosts, RSVPs, reviews or completes their profile, checks whether their
// referral now counts. Runs once the response is sent, so it never slows or
// fails the request. The check itself reads the database, so any change can
// trigger it.
export const trackReferralActivity = (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT') {
    res.on('finish', () => {
      if (res.statusCode < 300 && req.user?.referredBy) {
        checkReferral(req.user._id).catch((error) => console.error('Referral check failed:', error.message));
      }
    });
  }
  next();
};
