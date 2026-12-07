// Checks the live Firebase and Google sign-in setup without the app.
//
//   node scripts/checkPush.js                 credentials + FCM reachable
//   node scripts/checkPush.js <fcmToken>      ...and sends a test push to that phone
//
// Run it on the server after setting the FIREBASE_* values in .env.
import dotenv from 'dotenv';
import { getPushMessaging, firebaseCredentialsFromEnv } from '../services/pushService.js';
import { googleAudiences } from '../services/googleAuthService.js';

dotenv.config({ quiet: true });

const ok = (text) => console.log(`  OK    ${text}`);
const fail = (text) => {
  console.log(`  FAIL  ${text}`);
  process.exitCode = 1;
};

const credentials = firebaseCredentialsFromEnv();
console.log('Firebase');
if (!credentials) {
  fail('FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY is missing from .env');
  process.exit(1);
}
ok(`project ${credentials.projectId}, account ${credentials.clientEmail}`);

const messaging = getPushMessaging();

// Google signs in the service account: proves the private key is valid and
// the key has not been deleted or disabled.
try {
  const accessToken = await messaging.app.options.credential.getAccessToken();
  ok(`service account key accepted by Google (token valid ${Math.round(accessToken.expires_in / 60)} min)`);
} catch (error) {
  fail(`service account key rejected: ${error.message}`);
  process.exit(1);
}

// A dry run to a made-up phone: FCM answering "invalid token" means the API
// is enabled and the account may send.
try {
  await messaging.send({ token: 'nukkd-setup-check', notification: { title: 'check' } }, true);
  ok('FCM accepted a dry run');
} catch (error) {
  if (['messaging/invalid-argument', 'messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(error.code)) {
    ok('FCM API is enabled and this account may send (made-up token refused, as expected)');
  } else {
    fail(`FCM: ${error.code} ${error.message}`);
  }
}

const token = process.argv[2];
if (token) {
  try {
    const id = await messaging.send({
      token,
      notification: { title: 'Nukkd test', body: 'Push notifications are working.' },
      data: { route: 'Notifications' },
      android: { priority: 'high', notification: { sound: 'default' } },
    });
    ok(`test push sent to the phone (${id})`);
  } catch (error) {
    fail(`test push: ${error.code} ${error.message}`);
  }
}

console.log('Google sign-in');
const audiences = googleAudiences();
if (audiences.length) {
  ok(`GOOGLE_CLIENT_ID: ${audiences.join(', ')}`);
} else {
  fail('GOOGLE_CLIENT_ID is missing from .env');
}
if (process.env.ALLOW_MOCK_GOOGLE_LOGIN === 'true') {
  fail('ALLOW_MOCK_GOOGLE_LOGIN=true lets anyone sign in as anyone: remove it on the server');
} else {
  ok('mock Google tokens are refused');
}
