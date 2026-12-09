import { badRequest } from './httpError.js';

// Weekly opening hours, like Google Business Profile: a list of time ranges
// { day, opensAt, closesAt }. day is 0 (Sunday) to 6, times are minutes from
// midnight. A range that closes at or before it opens runs past midnight
// (e.g. 22:00 to 02:00); closesAt 1440 means midnight. Days with no range are
// closed. A day has at most MAX_RANGES_PER_DAY ranges.

export const MAX_RANGES_PER_DAY = 3;
const MINUTES_IN_DAY = 1440;

const isInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const overnight = (range) => range.closesAt <= range.opensAt;

const invalid = (message) => badRequest(message, { weeklyHours: message });

// Checks and sorts hours sent by the app. Throws a 400 with a message the
// owner can act on.
export const normaliseWeeklyHours = (value) => {
  if (!Array.isArray(value)) {
    throw invalid('Send the opening hours as a list.');
  }
  const ranges = value.map((r) => ({ day: Number(r?.day), opensAt: Number(r?.opensAt), closesAt: Number(r?.closesAt) }));
  ranges.forEach((r) => {
    if (!isInt(r.day, 0, 6) || !isInt(r.opensAt, 0, MINUTES_IN_DAY - 1) || !isInt(r.closesAt, 1, MINUTES_IN_DAY)) {
      throw invalid('One of the opening times is not valid.');
    }
    if (r.opensAt === r.closesAt) {
      throw invalid('Opening and closing times must be different.');
    }
  });
  if (!ranges.length) {
    throw invalid('Open on at least one day.');
  }
  ranges.sort((a, b) => a.day - b.day || a.opensAt - b.opensAt);
  for (let day = 0; day < 7; day += 1) {
    const today = ranges.filter((r) => r.day === day);
    if (today.length > MAX_RANGES_PER_DAY) {
      throw invalid(`Add up to ${MAX_RANGES_PER_DAY} time ranges a day.`);
    }
    today.forEach((r, i) => {
      const next = today[i + 1];
      if (next && (overnight(r) || next.opensAt < r.closesAt)) {
        throw invalid('Time ranges on the same day must not overlap.');
      }
    });
  }
  return ranges;
};

// The shop's hours as ranges. Shops saved before weekly hours had one range
// for a set of days (openDays, opensAt, closesAt).
export const weeklyHoursOf = (shop) => {
  if (shop.weeklyHours?.length) {
    return shop.weeklyHours.map(({ day, opensAt, closesAt }) => ({ day, opensAt, closesAt }));
  }
  if (shop.openDays?.length && shop.opensAt !== shop.closesAt) {
    return shop.openDays.map((day) => ({ day, opensAt: shop.opensAt, closesAt: shop.closesAt }));
  }
  return [];
};

// Open at `minutes` past midnight on `day`, counting ranges from the day
// before that run past midnight.
export const isOpenAt = (ranges, day, minutes) => {
  const yesterday = (day + 6) % 7;
  return ranges.some((r) => {
    if (r.day === day) {
      return overnight(r) ? minutes >= r.opensAt : minutes >= r.opensAt && minutes < r.closesAt;
    }
    return r.day === yesterday && overnight(r) && minutes < r.closesAt;
  });
};
