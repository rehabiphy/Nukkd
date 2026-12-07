import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import User from '../models/User.js';

// Phone push notifications through Firebase Cloud Messaging (FCM).
//
// Credentials come from the Firebase service account, set in .env:
//   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// Without them push is off and in-app notifications still work.

const APP_NAME = 'nukkd-push';

// A phone keeps a token until the app is uninstalled or its data cleared.
// More than this per account is old phones nobody uses.
export const MAX_DEVICES_PER_USER = 10;

// FCM answers these for a token that will never work again.
const STALE_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

// The private key may arrive with real line breaks (dotenv, double-quoted) or
// with literal "\n" (PM2, systemd, a hosting dashboard): both work.
export const firebaseCredentialsFromEnv = (env = process.env) => {
  const projectId = (env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = (env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }
  return { projectId, clientEmail, privateKey };
};

let messaging;

// The FCM client, or null when the FIREBASE_* settings are missing.
export const getPushMessaging = () => {
  if (messaging !== undefined) {
    return messaging;
  }
  const credentials = firebaseCredentialsFromEnv();
  if (!credentials) {
    console.warn('Push notifications are off: set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.');
    messaging = null;
    return messaging;
  }
  const app =
    getApps().find((a) => a.name === APP_NAME) ||
    initializeApp({ credential: cert(credentials), projectId: credentials.projectId }, APP_NAME);
  messaging = getMessaging(app);
  return messaging;
};

// FCM data values must be strings; objects (route params) are sent as JSON.
const toDataStrings = (data) =>
  Object.fromEntries(
    Object.entries(data || {})
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]),
  );

// One message for every phone the person is signed in on. The system shows
// `title` and `body` when the app is in the background; `data` tells the app
// what to open when the notification is tapped.
export const buildPushMessage = (tokens, { title, body = '', data = {} }) => ({
  tokens,
  notification: { title, body },
  data: toDataStrings(data),
  android: { priority: 'high', notification: { sound: 'default' } },
  apns: { payload: { aps: { sound: 'default' } } },
});

// The tokens FCM says are gone for good, so they can be forgotten.
export const staleTokens = (tokens, batchResponse) =>
  (batchResponse?.responses || [])
    .map((result, i) => (!result.success && STALE_TOKEN_CODES.has(result.error?.code) ? tokens[i] : null))
    .filter(Boolean);

// Sends a push to every phone `userId` is signed in on. Resolves to FCM's
// batch response, or null when push is off or the person has no phones.
export const sendPushToUser = async (userId, payload) => {
  const client = getPushMessaging();
  if (!client || !userId) {
    return null;
  }
  const user = await User.findById(userId).select('+pushTokens').lean();
  const tokens = (user?.pushTokens || []).map((device) => device.token).filter(Boolean);
  if (tokens.length === 0) {
    return null;
  }
  const response = await client.sendEachForMulticast(buildPushMessage(tokens, payload));
  const stale = staleTokens(tokens, response);
  if (stale.length > 0) {
    await User.updateOne({ _id: userId }, { $pull: { pushTokens: { token: { $in: stale } } } });
  }
  return response;
};

// Remembers this phone for the signed-in person. A phone belongs to whoever
// signed in on it last, so it is taken off any other account first.
export const registerDevice = async (userId, token, platform) => {
  await User.updateMany({ 'pushTokens.token': token }, { $pull: { pushTokens: { token } } });
  await User.updateOne(
    { _id: userId },
    {
      $push: {
        pushTokens: { $each: [{ token, platform, updatedAt: new Date() }], $slice: -MAX_DEVICES_PER_USER },
      },
    },
  );
};

export const unregisterDevice = (userId, token) =>
  User.updateOne({ _id: userId }, { $pull: { pushTokens: { token } } });
