import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { REFERRAL_BADGES } from '../config/catalog.js';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  DAILY_REFERRAL_LIMIT,
  REDEEM_WINDOW_DAYS,
  REVIEWABLE,
  badgeForCount,
  badgesFor,
  canRedeem,
  generateReferralCode,
  holdReasonFor,
  inviteLink,
  isMonthKey,
  isProfileComplete,
  isReferralCode,
  monthBounds,
  monthKeyOf,
  normalizeReferralCode,
  previousMonthKey,
  rankLeaderboard,
} from '../services/referralService.js';

const DAY = 24 * 60 * 60 * 1000;

describe('invite codes', () => {
  test('codes are 6 characters that cannot be misread', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateReferralCode();
      assert.equal(code.length, CODE_LENGTH);
      assert.ok(isReferralCode(code), code);
    }
    ['0', 'O', '1', 'I', 'L'].forEach((char) => assert.ok(!CODE_ALPHABET.includes(char), char));
  });

  test('every random byte maps into the alphabet', () => {
    const bytes = () => Buffer.from([0, 30, 31, 255, 128, 64]);
    const code = generateReferralCode(bytes);
    assert.equal(code, 'A9AHEC');
    assert.ok(isReferralCode(code));
  });

  test('codes are read in any case, with spaces or dashes', () => {
    assert.equal(normalizeReferralCode(' ab3-k9q '), 'AB3K9Q');
    assert.equal(normalizeReferralCode('ab3 k9q'), 'AB3K9Q');
    assert.equal(normalizeReferralCode(null), '');
    assert.ok(isReferralCode(normalizeReferralCode('ab3-k9q')));
  });

  test('anything else is not a code', () => {
    assert.ok(!isReferralCode(''));
    assert.ok(!isReferralCode('AB3K9'));
    assert.ok(!isReferralCode('AB3K9QX'));
    assert.ok(!isReferralCode('AB0K9Q'));
    assert.ok(!isReferralCode('{"$ne"'));
  });

  test('the link opens the download section and carries the code', () => {
    assert.equal(inviteLink('AB3K9Q'), 'https://nukkd.rehabiphy.com/?ref=AB3K9Q#download');
  });

  test('a code can be entered once, in the first week', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    const joined = (daysAgo) => new Date(now - daysAgo * DAY);
    assert.equal(canRedeem({ createdAt: joined(0), referredBy: null }, now), true);
    assert.equal(canRedeem({ createdAt: joined(REDEEM_WINDOW_DAYS), referredBy: null }, now), true);
    assert.equal(canRedeem({ createdAt: joined(REDEEM_WINDOW_DAYS + 1), referredBy: null }, now), false);
    assert.equal(canRedeem({ createdAt: joined(1), referredBy: 'u_asha' }, now), false);
    assert.equal(canRedeem({ referredBy: null }, now), false);
  });
});

describe('when a referral counts', () => {
  const complete = { fullName: 'Asha Kulkarni', interests: ['yoga', 'running', 'books'], city: 'Pune' };

  test('the profile needs a name, 3 interests and where they live', () => {
    assert.equal(isProfileComplete(complete), true);
    assert.equal(isProfileComplete({ ...complete, city: '', localityId: 'loc_baner' }), true);
    assert.equal(isProfileComplete({ ...complete, fullName: ' ' }), false);
    assert.equal(isProfileComplete({ ...complete, interests: ['yoga', 'running'] }), false);
    assert.equal(isProfileComplete({ ...complete, city: '' }), false);
    // Interests the app no longer offers do not count.
    assert.equal(isProfileComplete({ ...complete, knownInterests: () => ['yoga'] }), false);
  });

  test('a shared phone or a burst of referrals is held for an admin', () => {
    assert.equal(holdReasonFor({}), '');
    assert.equal(holdReasonFor({ recentSuccesses: DAILY_REFERRAL_LIMIT - 1 }), '');
    assert.match(holdReasonFor({ recentSuccesses: DAILY_REFERRAL_LIMIT }), /in one day/);
    assert.match(holdReasonFor({ sharedDevice: true }), /same phone/);
  });

  test('admins approve held or rejected referrals, and reject any that count or might', () => {
    assert.deepEqual(REVIEWABLE.approve, ['held', 'rejected']);
    assert.deepEqual(REVIEWABLE.reject, ['pending', 'held', 'successful']);
  });
});

describe('badges', () => {
  test('five badges at 1, 5, 10, 25 and 50 successful referrals', () => {
    assert.deepEqual(
      REFERRAL_BADGES.map((b) => [b.name, b.threshold]),
      [
        ['First Connector', 1],
        ['Neighbourhood Connector', 5],
        ['Community Builder', 10],
        ['Local Champion', 25],
        ['NUKKD Ambassador', 50],
      ],
    );
  });

  test('none yet: the first one is next', () => {
    const { badges, current, next } = badgesFor([]);
    assert.ok(badges.every((b) => !b.earned && b.earnedAt === null));
    assert.equal(current, null);
    assert.equal(next.id, 'first_connector');
    assert.equal(next.remaining, 1);
  });

  test('each badge is dated by the referral that reached it', () => {
    const times = [5, 1, 3, 2, 4, 6].map((day) => Date.UTC(2026, 11, day));
    const { badges, current, next } = badgesFor(times);
    assert.equal(badges[0].earnedAt, Date.UTC(2026, 11, 1));
    assert.equal(badges[1].earned, true);
    assert.equal(badges[1].earnedAt, Date.UTC(2026, 11, 5));
    assert.equal(badges[2].earned, false);
    assert.equal(current.id, 'neighbourhood_connector');
    assert.deepEqual([next.id, next.remaining], ['community_builder', 4]);
  });

  test('after the last badge there is nothing next', () => {
    assert.equal(badgesFor(Array.from({ length: 60 }, (_, i) => i)).next, null);
    assert.equal(badgeForCount(0), null);
    assert.equal(badgeForCount(9).id, 'neighbourhood_connector');
    assert.equal(badgeForCount(500).id, 'nukkd_ambassador');
  });
});

describe('monthly leaderboard', () => {
  test('months follow Indian time', () => {
    // 31 Dec 20:00 UTC is already 1 Jan in India.
    assert.equal(monthKeyOf(new Date('2026-12-31T20:00:00Z'), 'Asia/Kolkata'), '2027-01');
    assert.equal(monthKeyOf(new Date('2026-12-31T18:00:00Z'), 'Asia/Kolkata'), '2026-12');
    const { start, end } = monthBounds('2026-12', 'Asia/Kolkata');
    assert.equal(start.toISOString(), '2026-11-30T18:30:00.000Z');
    assert.equal(end.toISOString(), '2026-12-31T18:30:00.000Z');
  });

  test('month keys and the month before', () => {
    assert.equal(isMonthKey('2026-12'), true);
    assert.equal(isMonthKey('2026-13'), false);
    assert.equal(isMonthKey('december'), false);
    assert.equal(previousMonthKey('2027-01'), '2026-12');
    assert.equal(previousMonthKey('2026-10'), '2026-09');
  });

  const people = new Map([
    ['a', { city: 'Pune', leaderboardOptIn: true }],
    ['b', { city: 'pune ', leaderboardOptIn: true }],
    ['c', { city: 'Mumbai', leaderboardOptIn: true }],
    ['me', { city: 'Pune', leaderboardOptIn: false }],
    ['banned', { city: 'Pune', leaderboardOptIn: true, suspendedAt: new Date() }],
  ]);
  const rows = [
    { referrerId: 'a', count: 3, lastAt: '2026-12-10' },
    { referrerId: 'b', count: 3, lastAt: '2026-12-05' },
    { referrerId: 'c', count: 9, lastAt: '2026-12-01' },
    { referrerId: 'me', count: 4, lastAt: '2026-12-02' },
    { referrerId: 'banned', count: 20, lastAt: '2026-12-02' },
    { referrerId: 'gone', count: 30, lastAt: '2026-12-02' },
  ];

  test('most referrals first; on a tie, whoever got there first', () => {
    const { entries } = rankLeaderboard(rows, people, { viewerId: 'x', scope: 'all' });
    assert.deepEqual(
      entries.map((e) => [e.rank, e.referrerId, e.count]),
      [
        [1, 'c', 9],
        [2, 'b', 3],
        [3, 'a', 3],
      ],
    );
  });

  test('only people who agreed appear; you still see your own count', () => {
    const { entries, me } = rankLeaderboard(rows, people, { viewerId: 'me', scope: 'city', city: 'Pune' });
    assert.deepEqual(
      entries.map((e) => e.referrerId),
      ['b', 'a'],
    );
    assert.deepEqual(me, { count: 4, rank: null });
    const optedIn = new Map(people).set('me', { city: 'Pune', leaderboardOptIn: true });
    assert.deepEqual(rankLeaderboard(rows, optedIn, { viewerId: 'me', scope: 'city', city: 'Pune' }).me, { count: 4, rank: 1 });
  });

  test('the list has a limit', () => {
    assert.equal(rankLeaderboard(rows, people, { scope: 'all', limit: 2 }).entries.length, 2);
  });
});

