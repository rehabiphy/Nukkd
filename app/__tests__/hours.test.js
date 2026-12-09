import {
  checkDays,
  defaultDays,
  formatTime,
  fromDays,
  hoursRows,
  hoursStatus,
  isOpenAt,
  toDays,
  weeklyHoursOf,
} from '../src/core/utils/hours';

const at = (h, m = 0) => h * 60 + m;
// A date on the given weekday (0 = Sunday): 6 Dec 2026 is a Sunday.
const on = (day, h, m = 0) => new Date(2026, 11, 6 + day, h, m);

// Mon–Sat 4 PM – 8:30 PM with a morning range on Saturday, Sunday 10 AM – 2 PM.
const SHOP = [
  ...[1, 2, 3, 4, 5, 6].map((day) => ({ day, opensAt: at(16), closesAt: at(20, 30) })),
  { day: 6, opensAt: at(9), closesAt: at(13) },
  { day: 0, opensAt: at(10), closesAt: at(14) },
];

describe('opening hours', () => {
  test('times read like a signboard', () => {
    expect(formatTime(0)).toBe('12 AM');
    expect(formatTime(at(9))).toBe('9 AM');
    expect(formatTime(at(20, 30))).toBe('8:30 PM');
    expect(formatTime(1440)).toBe('12 AM');
  });

  test('days with the same hours are grouped, Monday first', () => {
    expect(hoursRows(SHOP)).toEqual([
      { label: 'Mon – Fri', value: '4 PM – 8:30 PM' },
      { label: 'Sat', value: '9 AM – 1 PM, 4 PM – 8:30 PM' },
      { label: 'Sun', value: '10 AM – 2 PM' },
    ]);
    expect(hoursRows([{ day: 1, opensAt: 0, closesAt: 1440 }])[0]).toEqual({ label: 'Mon', value: 'Open 24 hours' });
    expect(hoursRows([{ day: 1, opensAt: 0, closesAt: 1440 }])[1]).toEqual({ label: 'Tue – Sun', value: 'Closed' });
  });

  test('the status says when it closes, or when it opens next', () => {
    expect(hoursStatus(SHOP, on(1, 17))).toEqual({ open: true, label: 'Open · closes 8:30 PM' });
    expect(hoursStatus(SHOP, on(1, 12))).toEqual({ open: false, label: 'Closed · opens 4 PM' });
    expect(hoursStatus(SHOP, on(5, 21))).toEqual({ open: false, label: 'Closed · opens tomorrow 9 AM' });
    expect(hoursStatus([{ day: 3, opensAt: at(9), closesAt: at(17) }], on(4, 10))).toEqual({ open: false, label: 'Closed · opens Wed 9 AM' });
    expect(hoursStatus([], on(1, 10))).toBeNull();
  });

  test('a range past midnight is open the next morning', () => {
    const late = [{ day: 5, opensAt: at(22), closesAt: at(2) }];
    expect(isOpenAt(late, 6, at(1))).toBe(true);
    expect(hoursStatus(late, on(6, 1))).toEqual({ open: true, label: 'Open · closes 2 AM' });
  });

  test('older shops with one range read the same way', () => {
    expect(weeklyHoursOf({ openDays: [1], opensAt: at(9), closesAt: at(18) })).toEqual([{ day: 1, opensAt: at(9), closesAt: at(18) }]);
    expect(weeklyHoursOf({ hours: [{ value: 'Mon-Sat 4-8 pm' }] })).toEqual([]);
  });

  test('the form round-trips hours by day', () => {
    expect(fromDays(toDays(SHOP))).toEqual(expect.arrayContaining(SHOP));
    expect(fromDays(defaultDays())).toHaveLength(6);
  });

  test('the form refuses what the server would', () => {
    const empty = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
    expect(checkDays(empty)).toMatch(/at least one day/);
    expect(checkDays({ ...empty, 1: [{ opensAt: at(9), closesAt: at(9) }] })).toMatch(/Monday: opening and closing/);
    expect(checkDays({ ...empty, 2: [{ opensAt: at(9), closesAt: at(14) }, { opensAt: at(13), closesAt: at(18) }] })).toMatch(/Tuesday: the time ranges overlap/);
    expect(checkDays(defaultDays())).toBeNull();
  });
});
