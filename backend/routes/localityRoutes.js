import express from 'express';
import { findCities, getCityAt, getLocalities, setMyLocality } from '../controllers/localityController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', getLocalities);
router.put('/mine', protect, setMyLocality);
// Google Maps lookups cost money per call, so only signed-in users can make them.
router.get('/city', protect, getCityAt);
router.get('/cities', protect, findCities);

export default router;
