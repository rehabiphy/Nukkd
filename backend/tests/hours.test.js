import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { isOpenAt, normaliseWeeklyHours, weeklyHoursOf } from '../utils/hours.js';

const at = (h, m = 0) => h * 60 + m;
const MON = 1;
const TUE = 2;
const SUN = 0;

describe('weekly opening hours', () => {
  test('ranges are checked and sorted by day and time', () => {
    const hours = normaliseWeeklyHours([
      { day: SUN, opensAt: at(10), closesAt: at(14) },
      { day: MON, opensAt: at(16), closesAt: at(20, 30) },
      { day: MON, opensAt: at(9), closesAt: at(13) },
    ]);
    assert.deepEqual(hours.map((r) => [r.day, r.opensAt]), [[SUN, at(10)], [MON, at(9)], [MON, at(16)]]);
  });

  test('bad hours are refused with a message for the form', () => {
    const refuses = (value, pattern) =>
      assert.throws(() => normaliseWeeklyHours(value), (e) => e.status === 400 && pattern.test(e.details.weeklyHours));
    refuses([], /at least one day/);
    refuses('Mon-Sat 9-9', /list/);
    refuses([{ day: 7, opensAt: 0, closesAt: 60 }], /not valid/);
    refuses([{ day: MON, opensAt: at(9), closesAt: at(9) }], /different/);
    refuses([{ day: MON, opensAt: at(9), closesAt: at(14) }, { day: MON, opensAt: at(13), closesAt: at(18) }], /overlap/);
    refuses([1, 2, 3, 4].map((i) => ({ day: MON, opensAt: at(i * 2), closesAt: at(i * 2 + 1) })), /up to 3/);
  });

  test('open during a range, closed in the break between two', () => {
    const hours = normaliseWeeklyHours([
      { day: MON, opensAt: at(9), closesAt: at(13) },
      { day: MON, opensAt: at(16), closesAt: at(20, 30) },
    ]);
    assert.equal(isOpenAt(hours, MON, at(10)), true);
    assert.equal(isOpenAt(hours, MON, at(14)), false);
    assert.equal(isOpenAt(hours, MON, at(20, 29)), true);
    assert.equal(isOpenAt(hours, MON, at(20, 30)), false);
    assert.equal(isOpenAt(hours, TUE, at(10)), false);
  });

  test('a range past midnight counts on the next morning', () => {
    const hours = normaliseWeeklyHours([{ day: MON, opensAt: at(22), closesAt: at(2) }]);
    assert.equal(isOpenAt(hours, MON, at(23)), true);
    assert.equal(isOpenAt(hours, TUE, at(1)), true);
    assert.equal(isOpenAt(hours, TUE, at(3)), false);
    assert.equal(isOpenAt(hours, MON, at(1)), false);
  });

  test('open 24 hours is midnight to midnight', () => {
    const hours = normaliseWeeklyHours([{ day: SUN, opensAt: 0, closesAt: 1440 }]);
    assert.equal(isOpenAt(hours, SUN, 0), true);
    assert.equal(isOpenAt(hours, SUN, 1439), true);
    assert.equal(isOpenAt(hours, MON, 0), false);
  });

  test('older shops with one range for some days read the same way', () => {
    assert.deepEqual(weeklyHoursOf({ weeklyHours: [], openDays: [MON, TUE], opensAt: at(9), closesAt: at(18) }), [
      { day: MON, opensAt: at(9), closesAt: at(18) },
      { day: TUE, opensAt: at(9), closesAt: at(18) },
    ]);
    assert.deepEqual(weeklyHoursOf({ weeklyHours: [], openDays: [], hours: [{ value: 'Mon-Sat 4-8 pm' }] }), []);
  });
});
