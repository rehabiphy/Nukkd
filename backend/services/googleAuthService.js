import { OAuth2Client } from 'google-auth-library';
import { HttpError } from '../utils/httpError.js';

// Checks the ID token the app gets from Google Sign-In.
//
// GOOGLE_CLIENT_ID is the *Web* OAuth client (the app's `webClientId`): the
// token's audience. Several can be listed, comma-separated.

const client = new OAuth2Client();

export const googleAudiences = (env = process.env) =>
  String(env.GOOGLE_CLIENT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

// "mock_<email>" tokens sign in as anyone, so they only work on a developer's
// machine that opted in with ALLOW_MOCK_GOOGLE_LOGIN=true, and never in
// production.
export const mockGoogleLoginAllowed = (env = process.env) =>
  env.ALLOW_MOCK_GOOGLE_LOGIN === 'true' && env.NODE_ENV !== 'production';

// Resolves to { email, name, picture } for a genuine Google account, or throws
// an HttpError (400 no token, 401 rejected, 500 server not configured).
export const verifyGoogleIdToken = async (idToken, { env = process.env, verifier = client } = {}) => {
  if (typeof idToken !== 'string' || !idToken.trim()) {
    throw new HttpError(400, 'ID Token is required');
  }

  if (idToken.startsWith('mock_')) {
    if (!mockGoogleLoginAllowed(env)) {
      throw new HttpError(401, 'Invalid Google Token');
    }
    return {
      email: (idToken.slice('mock_'.length) || 'mockuser@gmail.com').trim().toLowerCase(),
      name: 'Mock Google User',
      picture: 'https://lh3.googleusercontent.com/a/default-user',
    };
  }

  const audience = googleAudiences(env);
  if (audience.length === 0) {
    throw new HttpError(500, 'Google sign-in is not set up on the server (GOOGLE_CLIENT_ID).');
  }

  let payload;
  try {
    const ticket = await verifier.verifyIdToken({ idToken, audience });
    payload = ticket.getPayload();
  } catch (error) {
    throw new HttpError(401, `Invalid Google Token: ${error.message}`);
  }

  if (!payload?.email || payload.email_verified === false) {
    throw new HttpError(401, 'Your Google account has no verified email address.');
  }
  return {
    email: payload.email.trim().toLowerCase(),
    name: payload.name || '',
    picture: payload.picture || '',
  };
};
