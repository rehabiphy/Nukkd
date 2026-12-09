import jwt from 'jsonwebtoken';
import { badRequest } from '../utils/httpError.js';

// Admin tokens carry this audience, so an app user's token is never accepted
// by the admin API and an admin token is never accepted by the app API.
export const ADMIN_AUDIENCE = 'nukkd-admin';
const ADMIN_TOKEN_LIFETIME = '12h';

const secret = () => process.env.JWT_SECRET || 'fallback_secret_key_12345';

export const signAdminToken = (admin) =>
  jwt.sign({ id: String(admin._id || admin.id) }, secret(), { audience: ADMIN_AUDIENCE, expiresIn: ADMIN_TOKEN_LIFETIME });

// The admin id inside a valid admin token. Throws for anything else,
// including an app user's token.
export const readAdminToken = (token) => jwt.verify(token, secret(), { audience: ADMIN_AUDIENCE }).id;

export const isAdminToken = (decoded) => {
  const aud = decoded?.aud;
  return aud === ADMIN_AUDIENCE || (Array.isArray(aud) && aud.includes(ADMIN_AUDIENCE));
};

// Slows down password guessing: after `max` failed sign-ins for one email from
// one address within `windowMs`, that pair is refused until the window ends.
// In memory, which is enough for one server process.
export const createLoginLimiter = ({ max = 5, windowMs = 15 * 60 * 1000, now = () => Date.now() } = {}) => {
  const failures = new Map();
  const live = (key) => {
    const entry = failures.get(key);
    if (entry && now() - entry.first > windowMs) {
      failures.delete(key);
      return null;
    }
    return entry;
  };
  return {
    // Minutes to wait, or 0 if a sign-in may be tried.
    blockedFor(key) {
      const entry = live(key);
      return entry && entry.count >= max ? Math.ceil((entry.first + windowMs - now()) / 60000) : 0;
    },
    fail(key) {
      const entry = live(key);
      failures.set(key, entry ? { ...entry, count: entry.count + 1 } : { first: now(), count: 1 });
    },
    succeed(key) {
      failures.delete(key);
    },
  };
};

export const REVIEW_STATUSES = ['verified', 'rejected'];
const MIN_NOTE = 10;
const MAX_NOTE = 300;

// Reads an admin's verify/reject decision from the request body. A rejection
// needs a reason, because the owner sees it and has to know what to fix.
export const reviewDecision = (body = {}) => {
  const status = body.status;
  if (!REVIEW_STATUSES.includes(status)) {
    throw badRequest('Choose verify or reject', { status: 'Choose verify or reject.' });
  }
  const note = String(body.note || '').trim();
  if (status === 'rejected' && note.length < MIN_NOTE) {
    throw badRequest('Say why the shop is rejected', {
      note: `Tell the owner what to fix (at least ${MIN_NOTE} characters).`,
    });
  }
  if (note.length > MAX_NOTE) {
    throw badRequest('The note is too long', { note: `Keep the note under ${MAX_NOTE} characters.` });
  }
  return { verification: status, verificationNote: status === 'rejected' ? note : '' };
};

// What the owner is told when their shop is reviewed. Opens My shop.
export const verificationNotice = (shop) =>
  shop.verification === 'verified'
    ? {
        type: 'shop',
        title: `${shop.name} is verified`,
        body: 'Your shop now shows the verified badge to neighbours.',
        target: { route: 'ManageShop', params: {} },
      }
    : {
        type: 'shop',
        title: `${shop.name} needs changes`,
        body: shop.verificationNote,
        target: { route: 'ManageShop', params: {} },
      };
