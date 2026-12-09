import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import jwt from 'jsonwebtoken';
import {
  createLoginLimiter,
  isAdminToken,
  readAdminToken,
  reviewDecision,
  signAdminToken,
  verificationNotice,
} from '../services/adminService.js';
import generateToken from '../utils/generateToken.js';

describe('admin tokens', () => {
  test('an admin token names its admin', () => {
    const token = signAdminToken({ _id: 'a1' });
    assert.equal(readAdminToken(token), 'a1');
    assert.equal(isAdminToken(jwt.decode(token)), true);
  });

  test('an app sign-in is not an admin token', () => {
    const userToken = generateToken('u1');
    assert.throws(() => readAdminToken(userToken));
    assert.equal(isAdminToken(jwt.decode(userToken)), false);
  });

  test('a token signed with another secret is refused', () => {
    const forged = jwt.sign({ id: 'a1' }, 'not-the-secret', { audience: 'nukkd-admin' });
    assert.throws(() => readAdminToken(forged));
  });
});

describe('admin sign-in limit', () => {
  test('locks one email from one address after 5 failures, until the window ends', () => {
    let clock = 0;
    const limiter = createLoginLimiter({ max: 5, windowMs: 15 * 60 * 1000, now: () => clock });
    for (let i = 0; i < 5; i += 1) {
      assert.equal(limiter.blockedFor('ip|a@x.com'), 0);
      limiter.fail('ip|a@x.com');
    }
    assert.equal(limiter.blockedFor('ip|a@x.com'), 15);
    assert.equal(limiter.blockedFor('ip|b@x.com'), 0);
    clock = 15 * 60 * 1000 + 1;
    assert.equal(limiter.blockedFor('ip|a@x.com'), 0);
  });

  test('a successful sign-in clears the failures', () => {
    const limiter = createLoginLimiter({ max: 2 });
    limiter.fail('k');
    limiter.succeed('k');
    limiter.fail('k');
    assert.equal(limiter.blockedFor('k'), 0);
  });
});

describe('shop review decision', () => {
  test('verifying clears any earlier note', () => {
    assert.deepEqual(reviewDecision({ status: 'verified', note: 'old note' }), { verification: 'verified', verificationNote: '' });
  });

  test('rejecting needs a reason the owner can act on', () => {
    assert.throws(() => reviewDecision({ status: 'rejected' }), (error) => error.status === 400 && !!error.details.note);
    assert.throws(() => reviewDecision({ status: 'rejected', note: 'bad' }), (error) => !!error.details.note);
    assert.deepEqual(reviewDecision({ status: 'rejected', note: '  Add the full shop address.  ' }), {
      verification: 'rejected',
      verificationNote: 'Add the full shop address.',
    });
  });

  test('only verify and reject are decisions', () => {
    ['pending', 'unverified', undefined, 'admin'].forEach((status) => {
      assert.throws(() => reviewDecision({ status }), (error) => !!error.details.status);
    });
  });

  test('the owner is told the result and taken to My shop', () => {
    const verified = verificationNotice({ name: 'Corner Bakery', verification: 'verified' });
    assert.equal(verified.title, 'Corner Bakery is verified');
    assert.deepEqual(verified.target, { route: 'ManageShop', params: {} });
    const rejected = verificationNotice({ name: 'Corner Bakery', verification: 'rejected', verificationNote: 'Add a photo of the shop front.' });
    assert.equal(rejected.title, 'Corner Bakery needs changes');
    assert.equal(rejected.body, 'Add a photo of the shop front.');
  });
});
