import express from 'express';
import { getMyReferrals, leaderboard, redeemCode, setLeaderboardConsent } from '../controllers/referralController.js';
import { protect } from '../middleware/authMiddleware.js';

// Refer & Grow (services/referralService.js).
const router = express.Router();

router.use(protect);
router.get('/me', getMyReferrals);
router.post('/redeem', redeemCode);
router.put('/leaderboard-consent', setLeaderboardConsent);
router.get('/leaderboard', leaderboard);

export default router;
