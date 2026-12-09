// Weekly opening hours, like Google Business Profile. A shop's hours are a
// list of ranges { day, opensAt, closesAt }: day 0 (Sunday) to 6, times in
// minutes from midnight. A range that closes at or before it opens runs past
// midnight; closesAt 1440 is midnight. Days without a range are closed.
// Mirrors backend/utils/hours.js.

export const MAX_RANGES_PER_DAY = 3;
export const MINUTES_IN_DAY = 1440;
// Monday first, as in Google and most shop signboards in India.
export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DEFAULT_RANGE = { opensAt: 10 * 60, closesAt: 20 * 60 };

const overnight = (range) => range.closesAt <= range.opensAt;

// "9 AM", "8:30 PM"; 0 and 1440 are "12 AM".
export const formatTime = (minutes) => {
  const m = ((minutes % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${((h + 11) % 12) + 1}${min ? `:${String(min).padStart(2, '0')}` : ''} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const formatRange = (range) =>
  range.opensAt === 0 && range.closesAt === MINUTES_IN_DAY ? 'Open 24 hours' : `${formatTime(range.opensAt)} – ${formatTime(range.closesAt)}`;

// The shop's hours as ranges. Older shops have one range for a set of days.
export const weeklyHoursOf = (shop) => {
  if (shop?.weeklyHours?.length) {
    return shop.weeklyHours;
  }
  if (shop?.openDays?.length && shop.opensAt !== shop.closesAt) {
    return shop.openDays.map((day) => ({ day, opensAt: shop.opensAt, closesAt: shop.closesAt }));
  }
  return [];
};

export const isOpenAt = (ranges, day, minutes) => {
  const yesterday = (day + 6) % 7;
  return ranges.some((r) => {
    if (r.day === day) {
      return overnight(r) ? minutes >= r.opensAt : minutes >= r.opensAt && minutes < r.closesAt;
    }
    return r.day === yesterday && overnight(r) && minutes < r.closesAt;
  });
};

const byTime = (a, b) => a.opensAt - b.opensAt;

// { open, label } for the shop page, e.g. "Open · closes 8:30 PM" or
// "Closed · opens Mon 4 PM". null when the hours are not known.
export const hoursStatus = (ranges, now = new Date()) => {
  if (!ranges.length) {
    return null;
  }
  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (isOpenAt(ranges, day, minutes)) {
    const yesterday = (day + 6) % 7;
    const current =
      ranges.find((r) => r.day === day && minutes >= r.opensAt && (overnight(r) || minutes < r.closesAt)) ||
      ranges.find((r) => r.day === yesterday && overnight(r) && minutes < r.closesAt);
    if (current.opensAt === 0 && current.closesAt === MINUTES_IN_DAY) {
      return { open: true, label: 'Open 24 hours' };
    }
    return { open: true, label: `Open · closes ${formatTime(current.closesAt)}` };
  }
  for (let ahead = 0; ahead < 7; ahead += 1) {
    const d = (day + ahead) % 7;
    const next = ranges
      .filter((r) => r.day === d && (ahead > 0 || r.opensAt > minutes))
      .sort(byTime)[0];
    if (next) {
      const when = ahead === 0 ? '' : ahead === 1 ? 'tomorrow ' : `${DAY_SHORT[d]} `;
      return { open: false, label: `Closed · opens ${when}${formatTime(next.opensAt)}` };
    }
  }
  return { open: false, label: 'Closed' };
};

// Rows for the shop page, with days that share hours grouped:
// [{ label: 'Mon – Sat', value: '4 PM – 8:30 PM' }, { label: 'Sun', value: 'Closed' }]
export const hoursRows = (ranges) => {
  const valueOf = (day) => {
    const today = ranges.filter((r) => r.day === day).sort(byTime);
    return today.length ? today.map(formatRange).join(', ') : 'Closed';
  };
  const groups = [];
  WEEK.forEach((day) => {
    const value = valueOf(day);
    const last = groups[groups.length - 1];
    if (last && last.value === value) {
      last.days.push(day);
    } else {
      groups.push({ days: [day], value });
    }
  });
  return groups.map(({ days, value }) => ({
    label: days.length === 1 ? DAY_SHORT[days[0]] : `${DAY_SHORT[days[0]]} – ${DAY_SHORT[days[days.length - 1]]}`,
    value,
  }));
};

// ---- Form -------------------------------------------------------------------

// The form keeps one list of ranges per day: { 0: [], 1: [{ opensAt, closesAt }], ... }.
export const toDays = (ranges) => {
  const days = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  ranges.forEach((r) => days[r.day].push({ opensAt: r.opensAt, closesAt: r.closesAt }));
  Object.values(days).forEach((list) => list.sort(byTime));
  return days;
};

export const fromDays = (days) =>
  WEEK.flatMap((day) => (days[day] || []).map((r) => ({ day, opensAt: r.opensAt, closesAt: r.closesAt })));

// A new shop starts open Monday to Saturday, 10 AM to 8 PM.
export const defaultDays = () => toDays(WEEK.filter((d) => d !== 0).map((day) => ({ day, ...DEFAULT_RANGE })));

// Same checks as the server. Returns a message, or null if the hours are fine.
export const checkDays = (days) => {
  const ranges = fromDays(days);
  if (!ranges.length) {
    return 'Open on at least one day.';
  }
  for (const day of WEEK) {
    const list = [...(days[day] || [])].sort(byTime);
    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      if (r.opensAt === r.closesAt) {
        return `${DAY_NAMES[day]}: opening and closing times must be different.`;
      }
      const next = list[i + 1];
      if (next && (overnight(r) || next.opensAt < r.closesAt)) {
        return `${DAY_NAMES[day]}: the time ranges overlap.`;
      }
    }
  }
  return null;
};
