import { DEFAULT_NOTIFICATION_PREFS } from '../config/catalog.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { registerDevice, unregisterDevice } from '../services/pushService.js';
import { badRequest, notFound } from '../utils/httpError.js';
import { paged, pagination } from '../utils/query.js';

const prefsOf = (user) => ({ ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs?.toObject?.() || user.notificationPrefs || {}) });

// @desc    Your notifications, newest first, with the unread count
// @route   GET /api/notifications?page&limit
// @access  Private
export const getNotifications = async (req, res) => {
  const page = pagination(req.query);
  const filter = { userId: req.user._id };
  const [docs, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, read: false }),
  ]);
  res.json({ ...paged(docs.map((d) => d.toJSON()), total, page), unreadCount });
};

// @desc    Unread count for the "4 alerts" badge
// @route   GET /api/notifications/unread-count
// @access  Private
export const getUnreadCount = async (req, res) => {
  res.json({ unreadCount: await Notification.countDocuments({ userId: req.user._id, read: false }) });
};

// @desc    Mark one notification read
// @route   PATCH /api/notifications/:id/read
// @access  Private
export const markRead = async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { read: true },
    { returnDocument: 'after' },
  );
  if (!notification) {
    throw notFound('Notification');
  }
  res.json(notification.toJSON());
};

// @desc    Mark all read
// @route   POST /api/notifications/read-all
// @access  Private
export const markAllRead = async (req, res) => {
  const result = await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
  res.json({ marked: result.modifiedCount, unreadCount: 0 });
};

const PLATFORMS = ['android', 'ios'];

const deviceToken = (body) => {
  const token = String(body?.token || '').trim();
  if (!token || token.length > 4096) {
    throw badRequest('Send the device token');
  }
  return token;
};

// @desc    Remember this phone for push notifications (its FCM token)
// @route   POST /api/notifications/devices  { token, platform: 'android' | 'ios' }
// @access  Private
export const addDevice = async (req, res) => {
  const platform = PLATFORMS.includes(req.body?.platform) ? req.body.platform : 'android';
  await registerDevice(req.user._id, deviceToken(req.body), platform);
  res.status(204).end();
};

// @desc    Stop push notifications to this phone (on sign-out)
// @route   DELETE /api/notifications/devices  { token }
// @access  Private
export const removeDevice = async (req, res) => {
  await unregisterDevice(req.user._id, deviceToken(req.body));
  res.status(204).end();
};

// @desc    Notification preferences (Settings > Notifications)
// @route   GET /api/notifications/preferences
// @access  Private
export const getPreferences = async (req, res) => {
  res.json(prefsOf(req.user));
};

// @desc    Turn kinds of notification on or off: send only the keys that change
// @route   PUT /api/notifications/preferences
// @access  Private
export const updatePreferences = async (req, res) => {
  const update = {};
  Object.entries(req.body || {}).forEach(([key, value]) => {
    if (!(key in DEFAULT_NOTIFICATION_PREFS)) {
      throw badRequest(`Unknown preference: ${key}`);
    }
    update[`notificationPrefs.${key}`] = !!value;
  });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { returnDocument: 'after' });
  res.json(prefsOf(user));
};
