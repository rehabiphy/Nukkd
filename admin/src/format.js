// Labels and dates as the admin panel shows them. Category ids match
// backend/config/catalog.js and the app's catalogue.

export const SHOP_CATEGORIES = {
  grocery: 'Grocery and daily needs',
  fashion: 'Fashion and tailoring',
  electronics: 'Electronics and repairs',
  home: 'Home and decor',
  sports: 'Sports and fitness',
  health: 'Health and wellness',
  books: 'Books and stationery',
  other: 'Bakeries and other stores',
};

export const STATUSES = {
  pending: { label: 'Pending', tone: 'warning' },
  verified: { label: 'Verified', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  unverified: { label: 'Not reviewed', tone: 'neutral' },
};

// The queues an admin works through, in order.
export const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'verified', label: 'Verified' },
  { id: 'unverified', label: 'Not reviewed' },
  { id: 'all', label: 'All' },
];

// Reasons admins give most often; one tap fills the note, which they can edit.
export const REJECT_REASONS = [
  'The address is incomplete. Add the building, street and landmark.',
  'The photo does not show the shop. Add a photo of the shop front or counter.',
  'The description does not say what you sell. Add the main products or services.',
  'This looks like a duplicate of another shop. Contact support if it is a second branch.',
  'The name does not match the business. Use the name on your signboard.',
];

export const categoryLabel = (id) => SHOP_CATEGORIES[id] || id;

const DAY = 24 * 60 * 60 * 1000;

// "today", "yesterday", "3 days ago", then a date.
export const ago = (ms, now = Date.now()) => {
  if (!ms) return '';
  const days = Math.floor((now - ms) / DAY);
  if (days <= 0) {
    const hours = Math.floor((now - ms) / (60 * 60 * 1000));
    if (hours <= 0) return 'just now';
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(ms);
};

export const formatDate = (ms) =>
  ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export const formatPrice = (rupees) =>
  `₹${Number(rupees || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const clock = (minutes) => {
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${suffix}`;
};

const WEEK = [1, 2, 3, 4, 5, 6, 0];

// Opening hours, one line per group of days with the same hours:
// "Mon – Sat: 4 PM – 8:30 PM", "Sun: Closed". Older shops have free text or
// one time range for a set of days.
export const hoursLines = (shop) => {
  const ranges = shop.weeklyHours?.length
    ? shop.weeklyHours
    : shop.openDays?.length
      ? shop.openDays.map((day) => ({ day, opensAt: shop.opensAt, closesAt: shop.closesAt }))
      : [];
  if (!ranges.length) {
    const text = (shop.hours || []).map((h) => h.value).filter(Boolean);
    return text.length ? text : ['Not given'];
  }
  const valueOf = (day) => {
    const today = ranges.filter((r) => r.day === day).sort((a, b) => a.opensAt - b.opensAt);
    return today.length
      ? today.map((r) => (r.opensAt === 0 && r.closesAt === 1440 ? 'Open 24 hours' : `${clock(r.opensAt)} – ${clock(r.closesAt)}`)).join(', ')
      : 'Closed';
  };
  const groups = [];
  WEEK.forEach((day) => {
    const value = valueOf(day);
    const last = groups[groups.length - 1];
    if (last && last.value === value) last.days.push(day);
    else groups.push({ days: [day], value });
  });
  return groups.map(({ days, value }) =>
    `${days.length === 1 ? DAY_NAMES[days[0]] : `${DAY_NAMES[days[0]]} – ${DAY_NAMES[days[days.length - 1]]}`}: ${value}`,
  );
};
