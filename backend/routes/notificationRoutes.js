import express from 'express';
import {
  addDevice,
  getNotifications,
  getPreferences,
  getUnreadCount,
  markAllRead,
  markRead,
  removeDevice,
  updatePreferences,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);
router.post('/read-all', markAllRead);
router.post('/devices', addDevice);
router.delete('/devices', removeDevice);
router.patch('/:id/read', markRead);

export default router;
