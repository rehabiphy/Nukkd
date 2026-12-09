import express from 'express';
import { getShop, getStats, listShops, login, me, reviewShop } from '../controllers/adminController.js';
import { protectAdmin } from '../middleware/adminMiddleware.js';

// The admin panel's API. Everything except signing in needs an admin token.
const router = express.Router();

router.post('/auth/login', login);
router.get('/auth/me', protectAdmin, me);
router.get('/stats', protectAdmin, getStats);
router.get('/shops', protectAdmin, listShops);
router.get('/shops/:id', protectAdmin, getShop);
router.patch('/shops/:id/verification', protectAdmin, reviewShop);

export default router;
