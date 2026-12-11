import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { KINDS } from '../labels.js';
import { go } from '../router.js';
import ContentDetail from './ContentDetail.jsx';
import { DateFilters, ItemRow, Pager } from './Parts.jsx';

// Filters from the link (#/content/users?status=suspended), then defaults.
const emptyFilters = (params, config) => ({
  ...Object.fromEntries(
    config.filters.map((f) => [f.key, f.options.some((o) => o.value === params[f.key]) ? params[f.key] : '']),
  ),
  q: '',
  from: '',
  to: '',
  sort: 'newest',
  reported: params.reported === '1',
  ownerId: params.owner || '',
  ownerName: params.ownerName || '',
  postId: params.post || '',
});

// Every item of one kind, with its filters; the selected one opens on the right.
export default function ContentPage({ kind, id, params, onChanged }) {
  const config = KINDS[kind];
  const [filters, setFilters] = useState(() => emptyFilters(params, config));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: 'loading', items: [], total: 0, hasMore: false });

  // Links such as "their posts" open this page with an owner filter.
  const paramsKey = JSON.stringify(params);
  useEffect(() => setFilters(emptyFilters(params, config)), [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Waits for a pause in typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.q.trim()), 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  const { q, ownerName, ...rest } = filters;
  const key = JSON.stringify({ ...rest, search });
  useEffect(() => setPage(1), [key]);

  const loadList = useCallback(() => {
    let live = true;
    setList((l) => ({ ...l, status: 'loading' }));
    const { ownerName: _name, q: _q, reported, ...query } = filters;
    api
      .content(kind, { ...query, q: search, reported: reported ? '1' : '', page, limit: 25 })
      .then((data) => live && setList({ status: 'ready', ...data }))
      .catch((error) => live && setList({ status: 'error', error: error.message, items: [], total: 0, hasMore: false }));
    return () => {
      live = false;
    };
  }, [kind, key, page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(loadList, [loadList]);

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = !!(filters.q || filters.from || filters.to || filters.reported || filters.ownerId || filters.postId ||
    config.filters.some((f) => filters[f.key]));

  // After an action: show the item's new state in the list, then refresh.
  const changed = (row) => {
    setList((l) => ({ ...l, items: l.items.map((item) => (item.id === row.id ? { ...item, ...row } : item)) }));
    onChanged();
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>{config.label}</h1>
        <p className="muted">
          {kind === 'users'
            ? 'Every account. Suspend people who break the rules, or delete an account for good.'
            : `Every ${config.one} on Nukkd, from every area. Open one to see its reports, and remove it if it breaks the rules.`}
        </p>
      </header>

      <div className="filters" role="search">
        <input
          className="search"
          type="search"
          placeholder={config.search}
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
          aria-label={`Search ${config.label.toLowerCase()}`}
        />
        {config.filters.map((f) => (
          <select key={f.key} value={filters[f.key] || ''} onChange={(e) => set({ [f.key]: e.target.value })} aria-label={f.label}>
            <option value="">{f.label}</option>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ))}
        <DateFilters from={filters.from} to={filters.to} onChange={set} />
        <select value={filters.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <label className="check">
          <input type="checkbox" checked={filters.reported} onChange={(e) => set({ reported: e.target.checked })} />
          Reported only
        </label>
        {filtered ? (
          <button type="button" className="btn ghost small" onClick={() => go(['content', kind])}>
            Clear filters
          </button>
        ) : null}
      </div>
      {filters.ownerId || filters.postId ? (
        <div className="active-filters">
          {filters.ownerId ? (
            <span className="chip static">
              By {filters.ownerName || 'one person'}
              <button type="button" aria-label="Remove this filter" onClick={() => set({ ownerId: '', ownerName: '' })}>
                ×
              </button>
            </span>
          ) : null}
          {filters.postId ? (
            <span className="chip static">
              On one post
              <button type="button" aria-label="Remove this filter" onClick={() => set({ postId: '' })}>
                ×
              </button>
            </span>
          ) : null}
        </div>
      ) : null}

      <div className={`split ${id ? 'has-detail' : ''}`}>
        <section className="list-pane" aria-label={config.label}>
          {list.status === 'error' ? (
            <div className="empty">
              <p>{list.error}</p>
              <button type="button" className="btn ghost small" onClick={loadList}>
                Try again
              </button>
            </div>
          ) : list.status === 'loading' && list.items.length === 0 ? (
            <div className="empty">Loading…</div>
          ) : list.items.length === 0 ? (
            <div className="empty">
              <strong>{filtered ? 'Nothing matches these filters' : `No ${config.label.toLowerCase()} yet`}</strong>
            </div>
          ) : (
            <ul className="shop-list">
              {list.items.map((item) => (
                <li key={item.id}>
                  <ItemRow item={item} selected={id === item.id} onSelect={() => go(['content', kind, item.id], params)} />
                </li>
              ))}
            </ul>
          )}
          {list.items.length ? <Pager page={page} hasMore={list.hasMore} total={list.total} onPage={setPage} /> : null}
        </section>

        <section className="detail-pane" aria-label="Details">
          {id ? (
            <ContentDetail key={`${kind}-${id}`} kind={kind} id={id} onClose={() => go(['content', kind], params)} onChanged={changed} />
          ) : (
            <div className="empty tall">
              <strong>Select a {config.one}</strong>
              <p className="muted">Everything about it appears here: who posted it, where, its reports, and the actions you can take.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
