import express from 'express';
import { findCities, findPlaces, getCityAt, getLocalities, getPlace, setMyLocality } from '../controllers/localityController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', optionalAuth, getLocalities);
router.put('/mine', protect, setMyLocality);
// Google Maps lookups cost money per call, so only signed-in users can make them.
router.get('/city', protect, getCityAt);
router.get('/cities', protect, findCities);
router.get('/places', protect, findPlaces);
router.get('/places/:placeId', protect, getPlace);

export default router;
