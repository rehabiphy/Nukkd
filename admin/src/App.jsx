import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken, whenSignedOut } from './api.js';
import ActivityLog from './components/ActivityLog.jsx';
import ContentPage from './components/ContentPage.jsx';
import Login from './components/Login.jsx';
import Overview from './components/Overview.jsx';
import ReferralsPage from './components/ReferralsPage.jsx';
import ReportsPage from './components/ReportsPage.jsx';
import ShopsPage from './components/ShopsPage.jsx';
import { initials } from './format.js';
import { KINDS, REFERRAL_TABS, REPORT_TABS } from './labels.js';
import { href, useRoute } from './router.js';

// The sidebar: what needs a decision first, then every kind of content.
const NAV = [
  { title: null, items: [{ id: 'overview', label: 'Overview', icon: 'home', to: ['overview'] }] },
  {
    title: 'Moderation',
    items: [
      { id: 'reports', label: 'Reports', icon: 'flag', to: ['reports', 'open'], badge: 'reports' },
      { id: 'shops', label: 'Shop verification', icon: 'shop', to: ['shops', 'pending'], badge: 'shops' },
      { id: 'referrals', label: 'Referral review', icon: 'referrals', to: ['referrals', 'held'], badge: 'referrals' },
    ],
  },
  {
    title: 'Content',
    items: ['posts', 'comments', 'listings', 'shops', 'activities', 'groups', 'users'].map((kind) => ({
      id: `content/${kind}`,
      label: KINDS[kind].label,
      icon: kind,
      to: ['content', kind],
    })),
  },
  { title: null, items: [{ id: 'log', label: 'Admin activity log', icon: 'log', to: ['log'] }] },
];

export default function App() {
  // null: checking the saved session; false: signed out.
  const [admin, setAdmin] = useState(getToken() ? null : false);
  const [notice, setNotice] = useState('');
  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState('');
  const { parts, params } = useRoute();

  useEffect(() => {
    whenSignedOut((message) => {
      setAdmin(false);
      setNotice(message || 'Your session has ended. Sign in again.');
    });
    if (getToken()) {
      api.me().then(setAdmin).catch(() => setAdmin(false));
    }
  }, []);

  const loadOverview = useCallback(() => {
    api
      .overview()
      .then((data) => {
        setOverview(data);
        setOverviewError('');
      })
      .catch((e) => setOverviewError(e.message));
  }, []);

  // Badges stay current: refreshed on every page change and after actions.
  const section = parts[0] || 'overview';
  useEffect(() => {
    if (admin) loadOverview();
  }, [admin, section, loadOverview]);

  const signOut = useCallback(() => {
    setToken(null);
    setAdmin(false);
    setNotice('');
  }, []);

  if (admin === null) {
    return <div className="splash">Loading…</div>;
  }

  if (!admin) {
    return (
      <Login
        notice={notice}
        onSignedIn={(result) => {
          setToken(result.token);
          setNotice('');
          setAdmin(result.admin);
        }}
      />
    );
  }

  const activeId = section === 'content' ? `content/${parts[1]}` : section;
  const badges = { reports: overview?.reports?.open, shops: overview?.shops?.pending, referrals: overview?.referrals?.held };

  let page;
  if (section === 'reports') {
    const tab = REPORT_TABS.some((t) => t.id === parts[1]) ? parts[1] : 'open';
    page = <ReportsPage tab={tab} id={parts[2] || null} onChanged={loadOverview} openCount={overview?.reports?.open} />;
  } else if (section === 'shops') {
    page = <ShopsPage onCounts={loadOverview} />;
  } else if (section === 'referrals') {
    const tab = REFERRAL_TABS.some((t) => t.id === parts[1]) ? parts[1] : 'held';
    page = <ReferralsPage tab={tab} onChanged={loadOverview} />;
  } else if (section === 'content' && KINDS[parts[1]]) {
    page = <ContentPage key={parts[1]} kind={parts[1]} id={parts[2] || null} params={params} onChanged={loadOverview} />;
  } else if (section === 'log') {
    page = <ActivityLog />;
  } else {
    page = <Overview overview={overview} error={overviewError} onRetry={loadOverview} />;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <div>
            <strong>Nukkd</strong>
            <span>Admin</span>
          </div>
        </div>
        <nav aria-label="Sections">
          {NAV.map((group, index) => (
            <div key={group.title || index} className="nav-group">
              {group.title ? <span className="nav-title">{group.title}</span> : null}
              {group.items.map((item) => (
                <a
                  key={item.id}
                  className={`nav-item ${activeId === item.id ? 'active' : ''}`}
                  href={href(item.to)}
                  aria-current={activeId === item.id ? 'page' : undefined}
                >
                  <span className="nav-icon" aria-hidden="true">
                    <Icon name={item.icon} />
                  </span>
                  {item.label}
                  {item.badge && badges[item.badge] ? <span className="nav-count">{badges[item.badge]}</span> : null}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="me">
            <span className="avatar small">{initials(admin.name)}</span>
            <div>
              <strong>{admin.name}</strong>
              <span>{admin.email}</span>
            </div>
          </div>
          <button type="button" className="btn ghost small" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="main">{page}</main>
    </div>
  );
}

// Simple line icons (Lucide shapes), 18px.
const PATHS = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M10 21v-6h4v6'],
  flag: ['M4 22V4', 'M4 4h13l-2 4 2 4H4'],
  shop: ['M3 9l1.5-5h15L21 9', 'M4 9v11h16V9', 'M3 9h18a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0', 'M10 20v-5h4v5'],
  posts: ['M4 4h16v16H4z', 'M8 8h8', 'M8 12h8', 'M8 16h5'],
  comments: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  listings: ['M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z', 'M7.5 7.5h.01'],
  shops: ['M3 9l1.5-5h15L21 9', 'M4 9v11h16V9', 'M9 20v-5h6v5'],
  activities: ['M4 5h16v16H4z', 'M16 3v4', 'M8 3v4', 'M4 11h16'],
  groups: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M22 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
  users: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  log: ['M12 8v4l3 2', 'M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  referrals: ['M20 12v10H4V12', 'M2 7h20v5H2z', 'M12 22V7', 'M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z', 'M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z'],
};

const Icon = ({ name }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {(PATHS[name] || PATHS.posts).map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);
