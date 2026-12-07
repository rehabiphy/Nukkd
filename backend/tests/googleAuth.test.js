import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { googleAudiences, mockGoogleLoginAllowed, verifyGoogleIdToken } from '../services/googleAuthService.js';

const WEB_CLIENT = '872276704541-q66qke82ejjcvsrkc14re6oo1lfki26v.apps.googleusercontent.com';
const env = { GOOGLE_CLIENT_ID: WEB_CLIENT };

// Stands in for Google: answers with `payload`, or fails with `error`.
const fakeVerifier = ({ payload, error } = {}) => {
  const calls = [];
  return {
    calls,
    verifyIdToken: async (options) => {
      calls.push(options);
      if (error) {
        throw error;
      }
      return { getPayload: () => payload };
    },
  };
};

const rejects = (promise, status, message) =>
  assert.rejects(promise, (err) => err.status === status && (!message || message.test(err.message)));

describe('Google sign-in', () => {
  test('a genuine token signs in with the Google email, lower-cased', async () => {
    const verifier = fakeVerifier({
      payload: { email: 'Asha.K@Gmail.com', email_verified: true, name: 'Asha K', picture: 'https://pic' },
    });
    const google = await verifyGoogleIdToken('eyJ.real.token', { env, verifier });
    assert.deepEqual(google, { email: 'asha.k@gmail.com', name: 'Asha K', picture: 'https://pic' });
  });

  test("the token's audience must be the app's Web client ID", async () => {
    const verifier = fakeVerifier({ payload: { email: 'a@b.com', email_verified: true } });
    await verifyGoogleIdToken('eyJ.real.token', { env, verifier });
    assert.deepEqual(verifier.calls[0], { idToken: 'eyJ.real.token', audience: [WEB_CLIENT] });
  });

  test('several client IDs can be listed', () => {
    assert.deepEqual(googleAudiences({ GOOGLE_CLIENT_ID: ' a.apps , b.apps ' }), ['a.apps', 'b.apps']);
  });

  test('a token Google rejects is a 401', async () => {
    const verifier = fakeVerifier({ error: new Error('Wrong recipient, payload audience != requiredAudience') });
    await rejects(verifyGoogleIdToken('eyJ.other.app', { env, verifier }), 401, /Wrong recipient/);
  });

  test('an account without a verified email is refused', async () => {
    const verifier = fakeVerifier({ payload: { email: 'a@b.com', email_verified: false } });
    await rejects(verifyGoogleIdToken('eyJ.real.token', { env, verifier }), 401, /verified/);
  });

  test('no token is a 400', async () => {
    await rejects(verifyGoogleIdToken(undefined, { env, verifier: fakeVerifier() }), 400);
    await rejects(verifyGoogleIdToken('  ', { env, verifier: fakeVerifier() }), 400);
  });

  test('a server without GOOGLE_CLIENT_ID says so instead of accepting tokens', async () => {
    await rejects(verifyGoogleIdToken('eyJ.real.token', { env: {}, verifier: fakeVerifier() }), 500, /GOOGLE_CLIENT_ID/);
  });

  test('the real Google verifier rejects a forged token', async () => {
    await rejects(verifyGoogleIdToken('not-a-google-token', { env }), 401);
  });
});

describe('mock Google tokens', () => {
  test('are refused by default, so nobody can sign in as someone else', async () => {
    const verifier = fakeVerifier();
    await rejects(verifyGoogleIdToken('mock_victim@gmail.com', { env, verifier }), 401);
    assert.equal(verifier.calls.length, 0);
  });

  test('are refused in production even when switched on', async () => {
    const prod = { ...env, NODE_ENV: 'production', ALLOW_MOCK_GOOGLE_LOGIN: 'true' };
    assert.equal(mockGoogleLoginAllowed(prod), false);
    await rejects(verifyGoogleIdToken('mock_victim@gmail.com', { env: prod }), 401);
  });

  test('work on a developer machine that opted in', async () => {
    const dev = { ...env, ALLOW_MOCK_GOOGLE_LOGIN: 'true' };
    const google = await verifyGoogleIdToken('mock_Dev_Tester@example.com', { env: dev });
    assert.equal(google.email, 'dev_tester@example.com');
  });
});
