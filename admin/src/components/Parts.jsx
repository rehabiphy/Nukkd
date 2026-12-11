import { ago, formatDate, initials } from '../format.js';
import { REPORT_REASONS } from '../labels.js';
import { href } from '../router.js';
import StatusPill from './StatusPill.jsx';

// One item in a list: picture, title, status, what it is, who and where.
export function ItemRow({ item, selected, onSelect, showStatus = true }) {
  return (
    <button
      type="button"
      className={`shop-row ${selected ? 'selected' : ''}`}
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
    >
      <span className="thumb">
        {item.imageUri ? <img src={item.imageUri} alt="" loading="lazy" /> : <span>{(item.title || '?')[0]}</span>}
      </span>
      <span className="shop-row-body">
        <span className="shop-row-top">
          <strong>{item.title || '(no text)'}</strong>
          {showStatus ? <StatusPill status={item.status} /> : null}
          {item.reportCount ? (
            <span className="report-badge" title="Open reports">
              {item.reportCount} {item.reportCount === 1 ? 'report' : 'reports'}
            </span>
          ) : null}
        </span>
        {item.meta?.length ? <span className="muted small">{item.meta.join(' · ')}</span> : null}
        <span className="muted small">
          {[item.owner?.name, item.localityName, ago(item.createdAt)].filter(Boolean).join(' · ')}
        </span>
      </span>
    </button>
  );
}

// Who owns something, with their contact details and a link to their account.
export function OwnerBlock({ owner, label = 'Posted by' }) {
  if (!owner) {
    return <p className="muted">The account no longer exists.</p>;
  }
  return (
    <div className="owner">
      {owner.avatarUri ? <img className="avatar" src={owner.avatarUri} alt="" /> : <span className="avatar">{initials(owner.name)}</span>}
      <div>
        <span className="muted small">{label}</span>
        <strong>
          <a href={href(['content', 'users', owner.id])}>{owner.name}</a>{' '}
          {owner.suspended ? <StatusPill status="suspended" /> : null}
        </strong>
        <span className="muted small">{[owner.email, owner.phone].filter(Boolean).join(' · ') || 'No contact details'}</span>
      </div>
    </div>
  );
}

// Reports about one thing: why, by whom, when, and what was done.
export function ReportList({ reports, emptyText = 'Nobody has reported this.' }) {
  if (!reports?.length) {
    return <p className="muted">{emptyText}</p>;
  }
  return (
    <ul className="report-list">
      {reports.map((r) => (
        <li key={r.id}>
          <div className="report-list-top">
            <strong>{REPORT_REASONS[r.reason] || r.reason}</strong>
            <StatusPill status={r.status} />
          </div>
          {r.details ? <p className="pre">{r.details}</p> : null}
          <span className="muted small">
            <a href={href(['reports', 'all', r.id])}>Report</a> by {r.reporter?.name || 'a deleted account'} · {formatDate(r.createdAt)}
            {r.resolvedBy ? ` · ${r.action || r.status} by ${r.resolvedBy.name}` : ''}
            {r.adminNote ? ` · “${r.adminNote}”` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Pager({ page, hasMore, total, onPage }) {
  if (page === 1 && !hasMore) {
    return total ? <div className="pager muted small">{total} in all</div> : null;
  }
  return (
    <div className="pager">
      <button type="button" className="btn ghost small" disabled={page === 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="muted small">
        Page {page} · {total} in all
      </span>
      <button type="button" className="btn ghost small" disabled={!hasMore} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

// The common filters every list has: dates and sort.
export function DateFilters({ from, to, onChange }) {
  return (
    <>
      <label className="filter-field">
        <span>From</span>
        <input type="date" value={from || ''} max={to || undefined} onChange={(e) => onChange({ from: e.target.value })} />
      </label>
      <label className="filter-field">
        <span>To</span>
        <input type="date" value={to || ''} min={from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
      </label>
    </>
  );
}
