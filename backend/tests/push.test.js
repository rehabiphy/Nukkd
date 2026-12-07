import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildPushMessage, firebaseCredentialsFromEnv, staleTokens } from '../services/pushService.js';

describe('Firebase credentials from .env', () => {
  const base = {
    FIREBASE_PROJECT_ID: 'nukkd-501116',
    FIREBASE_CLIENT_EMAIL: 'firebase-adminsdk@nukkd-501116.iam.gserviceaccount.com',
  };

  test('a key written with literal \\n (PM2, systemd) gets real line breaks', () => {
    const credentials = firebaseCredentialsFromEnv({
      ...base,
      FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
    });
    assert.equal(credentials.privateKey, '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----');
    assert.equal(credentials.projectId, 'nukkd-501116');
  });

  test('a key that already has line breaks (dotenv) is kept', () => {
    const credentials = firebaseCredentialsFromEnv({
      ...base,
      FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
    });
    assert.equal(credentials.privateKey, '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----');
  });

  test('push is off when any of the three is missing', () => {
    assert.equal(firebaseCredentialsFromEnv(base), null);
    assert.equal(firebaseCredentialsFromEnv({}), null);
  });
});

describe('push message', () => {
  test('carries the notification and the screen to open, as strings', () => {
    const message = buildPushMessage(['t1', 't2'], {
      title: 'Asha commented on your post',
      body: 'Count me in!',
      data: {
        notificationId: 'n1',
        type: 'comment',
        route: 'PostDetails',
        params: { postId: 'p1' },
        missing: undefined,
        empty: null,
      },
    });
    assert.deepEqual(message.tokens, ['t1', 't2']);
    assert.deepEqual(message.notification, { title: 'Asha commented on your post', body: 'Count me in!' });
    assert.deepEqual(message.data, {
      notificationId: 'n1',
      type: 'comment',
      route: 'PostDetails',
      params: '{"postId":"p1"}',
    });
    assert.equal(message.android.priority, 'high');
  });
});

describe('stale tokens', () => {
  test('only tokens FCM says are gone for good are forgotten', () => {
    const response = {
      responses: [
        { success: true },
        { success: false, error: { code: 'messaging/registration-token-not-registered' } },
        { success: false, error: { code: 'messaging/internal-error' } },
        { success: false, error: { code: 'messaging/invalid-registration-token' } },
      ],
    };
    assert.deepEqual(staleTokens(['ok', 'uninstalled', 'flaky', 'garbage'], response), ['uninstalled', 'garbage']);
  });
});
