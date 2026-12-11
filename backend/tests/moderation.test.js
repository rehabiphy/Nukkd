import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { REPORT_REASONS, REPORT_TARGET_TYPES } from '../config/catalog.js';
import { KINDS, KIND_FOR_REPORT, dateRange, dayBound, kindConfig, readReason } from '../services/moderationService.js';

describe('admin moderation', () => {
  test('a removal needs a reason the owner can read, and not an essay', () => {
    assert.equal(readReason({ reason: '  Adult content in the photo ' }), 'Adult content in the photo');
    assert.throws(() => readReason({ reason: 'bad' }), (e) => e.status === 400 && !!e.details?.reason);
    assert.throws(() => readReason({}), (e) => e.status === 400);
    assert.throws(() => readReason({ reason: 'x'.repeat(301) }), (e) => e.status === 400);
  });

  test('date filters cover whole days, and ignore anything that is not a date', () => {
    assert.equal(dayBound('2026-12-01').toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(dayBound('2026-12-01', true).toISOString(), '2026-12-01T23:59:59.999Z');
    assert.equal(dayBound('yesterday'), null);
    assert.deepEqual(dateRange('', ''), {});
    const range = dateRange('2026-12-01', '2026-12-31').createdAt;
    assert.equal(range.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(range.$lte.toISOString(), '2026-12-31T23:59:59.999Z');
  });

  test('everything people can report has a place in the panel, except private chats', () => {
    const reportable = REPORT_TARGET_TYPES.filter((t) => t !== 'conversation');
    assert.deepEqual(reportable.map((t) => KIND_FOR_REPORT[t]).sort(), Object.keys(KINDS).sort());
    assert.equal(KIND_FOR_REPORT.conversation, undefined);
    assert.ok(REPORT_TARGET_TYPES.includes('group'));
    assert.ok(REPORT_REASONS.includes('adult'));
  });

  test('an unknown kind is a 404', () => {
    assert.throws(() => kindConfig('passwords'), (e) => e.status === 404);
  });

  test('filters only take values the kind knows', () => {
    assert.deepEqual(KINDS.posts.filters({ type: 'poll', status: 'removed' }), { type: 'poll', moderationStatus: 'removed' });
    assert.deepEqual(KINDS.posts.filters({ type: 'nonsense', status: { $ne: 1 } }), {});
    assert.deepEqual(KINDS.listings.filters({ status: 'sold', category: 'books' }), { status: 'sold', category: 'books' });
    assert.deepEqual(KINDS.shops.filters({ status: 'pending' }), { verification: 'pending' });
    assert.deepEqual(KINDS.users.filters({ status: 'suspended' }), { suspendedAt: { $ne: null } });
    assert.deepEqual(KINDS.groups.filters({ category: 'running' }), { interestId: 'running' });
    const upcoming = KINDS.activities.filters({ status: 'upcoming', type: 'game' });
    assert.equal(upcoming.visibility, 'public');
    assert.ok(upcoming.endAt.$gte instanceof Date);
    assert.deepEqual(upcoming.category, { $in: ['sports', 'fitness'] });
  });

  test('rows show what an admin needs at a glance', () => {
    const post = KINDS.posts.row({ text: 'Avoid the Telibagh route today', type: 'recommendation', likedBy: [1, 2], moderationStatus: 'visible' });
    assert.deepEqual(post, {
      title: 'Avoid the Telibagh route today',
      text: 'Avoid the Telibagh route today',
      imageUri: null,
      status: 'visible',
      meta: ['Tip', '2 likes', null],
    });
    assert.equal(KINDS.posts.row({ text: 'x'.repeat(200), likedBy: [] }).title.length, 90);
    const user = KINDS.users.row({ fullName: 'Asha', suspendedAt: new Date(), isVerified: true, email: 'a@b.c' });
    assert.equal(user.status, 'suspended');
    assert.equal(KINDS.activities.row({ title: 'Cricket', visibility: 'cancelled', endAt: new Date() }).status, 'cancelled');
  });
});
