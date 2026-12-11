import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { ACTION_LABELS, KINDS } from '../labels.js';
import { LogItem } from './Overview.jsx';
import { DateFilters, Pager } from './Parts.jsx';

const emptyFilters = { action: '', kind: '', from: '', to: '' };

// Everything admins did, newest first, so each decision can be traced.
export default function ActivityLog() {
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: 'loading', items: [], total: 0, hasMore: false });
  const key = JSON.stringify(filters);

  useEffect(() => setPage(1), [key]);
  useEffect(() => {
    let live = true;
    api
      .actions({ ...filters, page, limit: 50 })
      .then((data) => live && setList({ status: 'ready', ...data }))
      .catch((error) => live && setList({ status: 'error', error: error.message, items: [], total: 0, hasMore: false }));
    return () => {
      live = false;
    };
  }, [key, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));

  return (
    <div className="page scroll">
      <header className="page-head">
        <h1>Admin activity log</h1>
        <p className="muted">Every removal, suspension, report decision and shop review, with who did it and why.</p>
      </header>
      <div className="filters">
        <select value={filters.action} onChange={(e) => set({ action: e.target.value })} aria-label="Action">
          <option value="">Every action</option>
          {Object.entries(ACTION_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select value={filters.kind} onChange={(e) => set({ kind: e.target.value })} aria-label="Kind">
          <option value="">Everything</option>
          {Object.entries(KINDS).map(([value, k]) => (
            <option key={value} value={value}>
              {k.label}
            </option>
          ))}
          <option value="reports">Reports</option>
        </select>
        <DateFilters from={filters.from} to={filters.to} onChange={set} />
        {Object.values(filters).some(Boolean) ? (
          <button type="button" className="btn ghost small" onClick={() => setFilters(emptyFilters)}>
            Clear filters
          </button>
        ) : null}
      </div>
      <section className="list-pane grow">
        {list.status === 'error' ? (
          <div className="empty">{list.error}</div>
        ) : list.status === 'loading' && !list.items.length ? (
          <div className="empty">Loading…</div>
        ) : list.items.length ? (
          <ul className="log-list padded">
            {list.items.map((a) => (
              <LogItem key={a.id} action={a} />
            ))}
          </ul>
        ) : (
          <div className="empty">Nothing matches.</div>
        )}
        {list.items.length ? <Pager page={page} hasMore={list.hasMore} total={list.total} onPage={setPage} /> : null}
      </section>
    </div>
  );
}
