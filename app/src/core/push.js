import { useEffect } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  deleteToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { api } from '../api/apiClient';
import { notificationsRepository } from '../data/repositories';
import { useToast } from './components';
import { useNav } from './navigation/NavigationContext';

// Push notifications (Firebase Cloud Messaging).
//
// The server sends one for every in-app notification (backend
// services/pushService.js). The system shows it while the app is in the
// background; tapping it opens the screen in its `route` and `params`.

const PLATFORM = Platform.OS === 'ios' ? 'ios' : 'android';

// The token this phone last gave the server, so sign-out can take it back.
let registeredToken = null;

// Android 13+ asks before showing notifications; older versions allow them.
const allowedToNotify = async () => {
  if (Platform.OS !== 'android' || Platform.Version < 33) {
    return true;
  }
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

const sendToken = async (token) => {
  if (!token) {
    return;
  }
  await api.post('/notifications/devices', { token, platform: PLATFORM });
  registeredToken = token;
};

// Asks for permission and tells the server this phone belongs to the
// signed-in account. Quiet: push is a bonus, never an error on screen.
export const registerForPush = async () => {
  try {
    if (!(await allowedToNotify())) {
      return null;
    }
    const token = await getToken(getMessaging());
    await sendToken(token);
    return token;
  } catch (error) {
    console.log('Push registration failed:', error?.message || error);
    return null;
  }
};

// On sign-out: the server stops sending to this phone, and the phone drops
// its token so the next account gets a fresh one. Call it while the session
// token is still set.
export const unregisterFromPush = async () => {
  const token = registeredToken;
  registeredToken = null;
  try {
    if (token) {
      await api.delete('/notifications/devices', { token });
    }
  } catch (error) {
    console.log('Push sign-out failed:', error?.message || error);
  }
  try {
    await deleteToken(getMessaging());
  } catch (error) {
    // Nothing to delete.
  }
};

// The screen a push opens: { route, params } from its data, or the
// notifications list when it names none.
export const pushTarget = (message) => {
  const data = message?.data || {};
  let params = {};
  if (typeof data.params === 'string' && data.params) {
    try {
      params = JSON.parse(data.params) || {};
    } catch (error) {
      params = {};
    }
  }
  return { route: data.route || 'Notifications', params };
};

// The app opened from a cold start by tapping a push is handled once.
let initialHandled = false;

// Rendered inside NavigationProvider while signed in: registers the phone,
// opens the screen of a tapped push, and shows pushes that arrive while the
// app is open as a toast.
export const PushNotifications = () => {
  const nav = useNav();
  const toast = useToast();

  useEffect(() => {
    const messaging = getMessaging();

    const open = (message) => {
      if (!message) {
        return;
      }
      const notificationId = message.data?.notificationId;
      if (notificationId) {
        api
          .patch(`/notifications/${notificationId}/read`)
          .then(() => notificationsRepository.loadUnreadCount())
          .catch(() => {});
      }
      const { route, params } = pushTarget(message);
      nav.navigate(route, params);
    };

    registerForPush();

    const unsubscribers = [
      onTokenRefresh(messaging, (token) => {
        sendToken(token).catch((error) => console.log('Push token refresh failed:', error?.message || error));
      }),
      onNotificationOpenedApp(messaging, open),
      onMessage(messaging, (message) => {
        const title = message.notification?.title;
        if (title) {
          toast.show(title);
        }
        notificationsRepository.loadUnreadCount().catch(() => {});
      }),
    ];

    if (!initialHandled) {
      initialHandled = true;
      getInitialNotification(messaging)
        .then(open)
        .catch(() => {});
    }

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [nav, toast]);

  return null;
};
