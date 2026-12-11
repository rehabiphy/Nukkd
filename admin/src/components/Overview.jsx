import { ago } from '../format.js';
import { ACTION_LABELS, KINDS } from '../labels.js';
import { href } from '../router.js';

const Card = ({ to, label, value, note, tone }) => (
  <a className={`stat-card ${tone || ''}`} href={to}>
    <span className="stat-label">{label}</span>
    <strong className="stat-value">{value ?? '–'}</strong>
    {note ? <span className="muted small">{note}</span> : null}
  </a>
);

// The first page after signing in: what needs attention, then how much there is.
export default function Overview({ overview, error, onRetry }) {
  if (error) {
    return (
      <div className="page">
        <div className="empty">
          <p>{error}</p>
          <button type="button" className="btn ghost small" onClick={onRetry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  const o = overview || {};
  return (
    <div className="page scroll">
      <header className="page-head">
        <h1>Overview</h1>
        <p className="muted">What needs your attention, and everything on Nukkd at a glance.</p>
      </header>

      <h3 className="section-title">Needs attention</h3>
      <div className="stat-grid">
        <Card to={href(['reports', 'open'])} label="Open reports" value={o.reports?.open} tone={o.reports?.open ? 'alert' : ''} note="Oldest first" />
        <Card to={href(['shops', 'pending'])} label="Shops waiting for verification" value={o.shops?.pending} tone={o.shops?.pending ? 'alert' : ''} />
        <Card to={href(['content', 'users'], { status: 'suspended' })} label="Suspended accounts" value={o.users?.suspended} />
        <Card to={href(['content', 'posts'], { status: 'removed' })} label="Removed posts" value={o.posts?.removed} />
      </div>

      <h3 className="section-title">Everything on Nukkd</h3>
      <div className="stat-grid">
        <Card to={href(['content', 'users'])} label={KINDS.users.label} value={o.users?.total} />
        <Card to={href(['content', 'posts'])} label={KINDS.posts.label} value={o.posts?.total} />
        <Card to={href(['content', 'comments'])} label={KINDS.comments.label} value={o.comments?.total} />
        <Card to={href(['content', 'listings'])} label={KINDS.listings.label} value={o.listings?.total} />
        <Card to={href(['content', 'shops'])} label={KINDS.shops.label} value={o.shops?.total} />
        <Card to={href(['content', 'activities'])} label={KINDS.activities.label} value={o.activities?.total} note={o.activities ? `${o.activities.upcoming} upcoming` : null} />
        <Card to={href(['content', 'groups'])} label={KINDS.groups.label} value={o.groups?.total} />
      </div>

      <h3 className="section-title">
        Latest admin actions <a className="small" href={href(['log'])}>See all</a>
      </h3>
      {o.recentActions?.length ? (
        <ul className="log-list">
          {o.recentActions.map((a) => (
            <LogItem key={a.id} action={a} />
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing yet.</p>
      )}
    </div>
  );
}

export function LogItem({ action }) {
  const link = KINDS[action.kind] ? href(['content', action.kind, action.targetId]) : action.kind === 'reports' ? href(['reports', 'all', action.targetId]) : null;
  return (
    <li>
      <strong>{ACTION_LABELS[action.action] || action.action}</strong>{' '}
      {link ? <a href={link}>{action.label || action.targetId}</a> : action.label || action.targetId}
      {action.reason ? <span className="muted"> · “{action.reason}”</span> : null}
      <span className="muted small">
        {' '}
        · {action.admin?.name || 'an admin'} · {ago(action.createdAt)}
      </span>
    </li>
  );
}
