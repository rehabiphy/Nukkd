import { api } from '../../api/apiClient';
import { withPeople } from '../cache';
import { setState } from '../store';

// Refer & Grow: your invite code, how your referrals are doing, your badges
// and the monthly leaderboard (backend services/referralService.js).

// The text shared with friends: the code, and where to get the app.
export const inviteMessage = ({ code, link }) =>
  `Join me on Nukkd, the app for our neighbourhood. Sign up with my invite code ${code} and we'll be friends straight away. ${link}`;

const boardKey = (month, scope) => `${month || 'current'}|${scope || 'default'}`;

export const referralsRepository = {
  summary: (state) => state.referrals,

  loadSummary: async () => {
    const summary = await api.get('/referrals/me');
    // The people you invited are cached, so their rows open their profiles.
    setState((s) => ({ ...withPeople(s, summary.referrals.map((r) => r.user)), referrals: summary }));
    return summary;
  },

  // A friend's code, entered after signing up. Resolves to the new friend,
  // who is in Friends from now on.
  redeem: async (code) => {
    const friend = await api.post('/referrals/redeem', { code: code.trim() });
    setState((s) => ({ ...withPeople(s, [friend]), referrals: s.referrals ? { ...s.referrals, canRedeem: false } : s.referrals }));
    return friend;
  },

  // Consent to appear on the leaderboard. Leaderboards load again with it.
  setLeaderboardOptIn: async (optIn) => {
    const { leaderboardOptIn } = await api.put('/referrals/leaderboard-consent', { optIn });
    setState((s) => ({
      ...s,
      referrals: s.referrals ? { ...s.referrals, leaderboardOptIn } : s.referrals,
      leaderboards: {},
    }));
    return leaderboardOptIn;
  },

  // month: undefined (this month) or 'YYYY-MM'; scope: undefined, 'city' or 'all'.
  leaderboard: (state, { month, scope } = {}) => state.leaderboards[boardKey(month, scope)] || null,

  loadLeaderboard: async ({ month, scope } = {}) => {
    const board = await api.get('/referrals/leaderboard', { month, scope });
    setState((s) => ({
      ...withPeople(s, board.entries.map((e) => e.user)),
      leaderboards: { ...s.leaderboards, [boardKey(month, scope)]: board },
    }));
    return board;
  },
};
