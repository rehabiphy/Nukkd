import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { sendPushToUser } from './pushService.js';

// Creates an in-app notification for `userId` unless they turned that kind
// off in Settings > Notifications. Never notifies people about their own actions.
// Failures are logged, not thrown: a missed notification must not fail the
// action that caused it.
export const notify = async (userId, { type, title, body = '', target = null }, actorId = null) => {
  if (!userId || (actorId && String(userId) === String(actorId))) {
    return null;
  }
  try {
    const recipient = await User.findById(userId).select('notificationPrefs blockedUsers').lean();
    if (!recipient || recipient.notificationPrefs?.[type] === false) {
      return null;
    }
    if (actorId && (recipient.blockedUsers || []).some((id) => String(id) === String(actorId))) {
      return null;
    }
    const notification = await Notification.create({ userId, type, title, body: body.slice(0, 300), target });
    // "Push notifications" in Settings is the master switch for phone alerts;
    // the in-app list still gets everything the person chose.
    if (recipient.notificationPrefs?.push !== false) {
      pushToPhones(userId, notification);
    }
    return notification;
  } catch (error) {
    console.error('Notification failed:', error.message);
    return null;
  }
};

// Also shows it on the person's phones. Not awaited: the action that caused it
// answers without waiting for FCM, and a failed push is only logged.
const pushToPhones = (userId, notification) => {
  sendPushToUser(userId, {
    title: notification.title,
    body: notification.body,
    data: {
      notificationId: String(notification._id),
      type: notification.type,
      route: notification.target?.route,
      params: notification.target?.params,
    },
  }).catch((error) => console.error('Push failed:', error.message));
};
