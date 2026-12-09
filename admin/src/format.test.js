import { describe, expect, test } from 'vitest';
import { TABS, STATUSES, ago, categoryLabel, hoursLines, initials } from './format.js';

describe('format', () => {
  const now = Date.UTC(2026, 11, 9, 12);
  const hours = (n) => n * 60 * 60 * 1000;

  test('waiting time reads naturally', () => {
    expect(ago(now - 1000, now)).toBe('just now');
    expect(ago(now - hours(3), now)).toBe('3 hours ago');
    expect(ago(now - hours(30), now)).toBe('yesterday');
    expect(ago(now - hours(24 * 4), now)).toBe('4 days ago');
  });

  test('weekly hours are grouped by days with the same hours', () => {
    const weeklyHours = [1, 2, 3, 4, 5, 6].map((day) => ({ day, opensAt: 960, closesAt: 1230 }));
    weeklyHours.push({ day: 0, opensAt: 600, closesAt: 840 }, { day: 6, opensAt: 540, closesAt: 780 });
    expect(hoursLines({ weeklyHours })).toEqual([
      'Mon – Fri: 4 PM – 8:30 PM',
      'Sat: 9 AM – 1 PM, 4 PM – 8:30 PM',
      'Sun: 10 AM – 2 PM',
    ]);
    expect(hoursLines({ weeklyHours: [{ day: 3, opensAt: 0, closesAt: 1440 }] })).toContain('Wed: Open 24 hours');
  });

  test('older shops show their text or single range', () => {
    expect(hoursLines({ hours: [{ label: 'Opening hours', value: 'Mon-Sat 9 AM - 9 PM' }] })).toEqual(['Mon-Sat 9 AM - 9 PM']);
    expect(hoursLines({ hours: [], openDays: [1, 2], opensAt: 570, closesAt: 1260 })[0]).toBe('Mon – Tue: 9:30 AM – 9 PM');
    expect(hoursLines({ hours: [] })).toEqual(['Not given']);
  });

  test('every status the server sends has a tab and a label', () => {
    ['pending', 'verified', 'rejected', 'unverified'].forEach((status) => {
      expect(STATUSES[status]).toBeDefined();
      expect(TABS.some((tab) => tab.id === status)).toBe(true);
    });
  });

  test('labels and initials', () => {
    expect(categoryLabel('health')).toBe('Health and wellness');
    expect(initials('Asha Patil')).toBe('AP');
    expect(initials('')).toBe('?');
  });
});
