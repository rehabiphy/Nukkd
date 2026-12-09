import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken, whenSignedOut } from './api.js';
import Login from './components/Login.jsx';
import ShopsPage from './components/ShopsPage.jsx';
import { initials } from './format.js';

export default function App() {
  // null: checking the saved session; false: signed out.
  const [admin, setAdmin] = useState(getToken() ? null : false);
  const [notice, setNotice] = useState('');
  const [pendingCount, setPendingCount] = useState(null);

  useEffect(() => {
    whenSignedOut((message) => {
      setAdmin(false);
      setNotice(message || 'Your session has ended. Sign in again.');
    });
    if (getToken()) {
      api.me().then(setAdmin).catch(() => setAdmin(false));
    }
  }, []);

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
          <a className="nav-item active" href="#/shops/pending" aria-current="page">
            <span className="nav-icon" aria-hidden="true">
              <ShopIcon />
            </span>
            Shop verification
            {pendingCount ? <span className="nav-count">{pendingCount}</span> : null}
          </a>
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
      <main className="main">
        <ShopsPage onCounts={(counts) => setPendingCount(counts.pending)} />
      </main>
    </div>
  );
}

const ShopIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l1.5-5h15L21 9" />
    <path d="M4 9v11h16V9" />
    <path d="M3 9h18a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0" />
    <path d="M10 20v-5h4v5" />
  </svg>
);
