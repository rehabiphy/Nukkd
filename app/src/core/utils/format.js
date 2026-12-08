const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const formatPrice = (amount) => {
  if (amount === 0) {
    return 'Free';
  }
  if (amount == null || Number.isNaN(Number(amount))) {
    return '';
  }
  // Indian digit grouping: 1,25,000
  const digits = String(Math.round(Number(amount)));
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `₹${rest ? `${rest},` : ''}${last3}`;
};

export const timeAgo = (timestamp, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60000));
  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hr ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return days === 1 ? 'Yesterday' : `${days} days ago`;
  }
  return formatDate(timestamp);
};

export const formatDate = (timestamp) => {
  const d = new Date(timestamp);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const formatDayDate = (timestamp) => {
  const d = new Date(timestamp);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const formatTime = (timestamp) => {
  const d = new Date(timestamp);
  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
};

const startOfDay = (timestamp) => {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// "Today", "Tomorrow" or "Sat, 14 Dec" for the day of a timestamp.
export const formatDay = (timestamp, now = Date.now()) => {
  const days = Math.round((startOfDay(timestamp) - startOfDay(now)) / 86400000);
  if (days === 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Tomorrow';
  }
  return formatDayDate(timestamp);
};

// "Today · 6:30 PM", the orange date line on game and event cards.
export const formatWhen = (timestamp, now = Date.now()) => `${formatDay(timestamp, now)} · ${formatTime(timestamp)}`;

export const formatTimeRange = (start, end) => `${formatTime(start)} – ${formatTime(end)}`;

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || '?';

export const pluralize = (count, singular, plural = `${singular}s`) =>
  `${count} ${count === 1 ? singular : plural}`;

export const matchesQuery = (query, ...fields) => {
  const q = (query || '').trim().toLowerCase();
  if (!q) {
    return true;
  }
  return fields.some((field) => String(field || '').toLowerCase().includes(q));
};
