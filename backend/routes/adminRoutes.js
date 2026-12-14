import express from 'express';
import {
  deleteUser,
  getContent,
  getOverview,
  getReport,
  listActions,
  listContent,
  listReports,
  removeContent,
  restoreContent,
  suspendUser,
  unsuspendUser,
  updateReport,
} from '../controllers/adminContentController.js';
import { getShop, getStats, listShops, login, me, reviewShop } from '../controllers/adminController.js';
import { listReferrals, reviewReferralDecision } from '../controllers/adminReferralController.js';
import { protectAdmin } from '../middleware/adminMiddleware.js';

// The admin panel's API. Everything except signing in needs an admin token.
const router = express.Router();

router.post('/auth/login', login);
router.get('/auth/me', protectAdmin, me);
router.get('/stats', protectAdmin, getStats);
router.get('/shops', protectAdmin, listShops);
router.get('/shops/:id', protectAdmin, getShop);
router.patch('/shops/:id/verification', protectAdmin, reviewShop);

// Moderation: every kind of content, people, reports and the activity log.
router.get('/overview', protectAdmin, getOverview);
router.get('/content/:kind', protectAdmin, listContent);
router.get('/content/:kind/:id', protectAdmin, getContent);
router.delete('/content/:kind/:id', protectAdmin, removeContent);
router.post('/content/posts/:id/restore', protectAdmin, restoreContent);
router.post('/users/:id/suspend', protectAdmin, suspendUser);
router.post('/users/:id/unsuspend', protectAdmin, unsuspendUser);
router.delete('/users/:id', protectAdmin, deleteUser);
router.get('/reports', protectAdmin, listReports);
router.get('/reports/:id', protectAdmin, getReport);
router.patch('/reports/:id', protectAdmin, updateReport);
router.get('/actions', protectAdmin, listActions);

// Refer & Grow: referrals held as suspicious.
router.get('/referrals', protectAdmin, listReferrals);
router.patch('/referrals/:id', protectAdmin, reviewReferralDecision);

export default router;
