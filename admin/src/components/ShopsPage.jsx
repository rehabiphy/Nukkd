import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { TABS, ago, categoryLabel } from '../format.js';
import ShopReview from './ShopReview.jsx';
import StatusPill from './StatusPill.jsx';

// The place in the panel lives in the URL hash (#/shops/pending/<shopId>),
// so a reload or a shared link opens the same shop.
const readHash = () => {
  const [, section, tab, id] = window.location.hash.split('/');
  return {
    tab: section === 'shops' && TABS.some((t) => t.id === tab) ? tab : 'pending',
    id: section === 'shops' && id ? id : null,
  };
};

const go = (tab, id) => {
  window.location.hash = `/shops/${tab}${id ? `/${id}` : ''}`;
};

export default function ShopsPage({ onCounts }) {
  const [route, setRoute] = useState(readHash);
  const [counts, setCounts] = useState(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: 'loading', items: [], total: 0, hasMore: false });

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const loadCounts = useCallback(() => {
    api
      .stats()
      .then(({ shops }) => {
        setCounts(shops);
        onCounts(shops);
      })
      .catch(() => {});
  }, [onCounts]);

  useEffect(loadCounts, [loadCounts]);

  // Waits for a pause in typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => setPage(1), [route.tab, search]);

  const loadList = useCallback(() => {
    let live = true;
    setList((l) => ({ ...l, status: 'loading' }));
    api
      .shops({ status: route.tab, q: search, page })
      .then((data) => live && setList({ status: 'ready', ...data }))
      .catch((error) => live && setList({ status: 'error', error: error.message, items: [], total: 0, hasMore: false }));
    return () => {
      live = false;
    };
  }, [route.tab, search, page]);

  useEffect(loadList, [loadList]);

  // After a decision: refresh the counts and the list, and in the pending
  // queue move straight on to the next shop waiting.
  const reviewed = (shop) => {
    loadCounts();
    const leaves = route.tab !== 'all' && shop.verification !== route.tab;
    const items = leaves ? list.items.filter((s) => s.id !== shop.id) : list.items.map((s) => (s.id === shop.id ? shop : s));
    setList((l) => ({ ...l, items, total: leaves ? l.total - 1 : l.total }));
    if (leaves && route.tab === 'pending') {
      const index = list.items.findIndex((s) => s.id === shop.id);
      const next = items[index] || items[index - 1];
      go(route.tab, next?.id);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Shop verification</h1>
          <p className="muted">New shops show "Verification pending" in the app until you verify or reject them. The owner is notified either way.</p>
        </div>
      </header>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Verification status">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={route.tab === tab.id}
              className={`tab ${route.tab === tab.id ? 'active' : ''}`}
              onClick={() => go(tab.id)}
            >
              {tab.label}
              {counts ? <span className="tab-count">{tab.id === 'all' ? counts.total : counts[tab.id] || 0}</span> : null}
            </button>
          ))}
        </div>
        <input
          className="search"
          type="search"
          placeholder="Search name, address or description"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search shops"
        />
      </div>

      <div className={`split ${route.id ? 'has-detail' : ''}`}>
        <section className="list-pane" aria-label="Shops">
          {list.status === 'error' ? (
            <div className="empty">
              <p>{list.error}</p>
              <button type="button" className="btn ghost small" onClick={loadList}>
                Try again
              </button>
            </div>
          ) : list.status === 'loading' && list.items.length === 0 ? (
            <div className="empty">Loading shops…</div>
          ) : list.items.length === 0 ? (
            <div className="empty">
              <strong>{search ? 'No shops match your search' : route.tab === 'pending' ? 'All caught up' : 'No shops here'}</strong>
              <p className="muted">{route.tab === 'pending' && !search ? 'No shop is waiting for verification.' : ''}</p>
            </div>
          ) : (
            <ul className="shop-list">
              {list.items.map((shop) => (
                <li key={shop.id}>
                  <button
                    type="button"
                    className={`shop-row ${route.id === shop.id ? 'selected' : ''}`}
                    onClick={() => go(route.tab, shop.id)}
                    aria-current={route.id === shop.id ? 'true' : undefined}
                  >
                    <span className="thumb">
                      {shop.coverUri ? <img src={shop.coverUri} alt="" loading="lazy" /> : <span>{shop.name[0]}</span>}
                    </span>
                    <span className="shop-row-body">
                      <span className="shop-row-top">
                        <strong>{shop.name}</strong>
                        {route.tab === 'all' ? <StatusPill status={shop.verification} /> : null}
                      </span>
                      <span className="muted small">
                        {categoryLabel(shop.category)} · {shop.localityName}
                      </span>
                      <span className="muted small">
                        {shop.owner?.name || 'Unknown owner'} ·{' '}
                        {shop.verification === 'pending' ? `waiting since ${ago(shop.updatedAt)}` : `updated ${ago(shop.updatedAt)}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.items.length > 0 && (page > 1 || list.hasMore) ? (
            <div className="pager">
              <button type="button" className="btn ghost small" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <span className="muted small">Page {page}</span>
              <button type="button" className="btn ghost small" disabled={!list.hasMore} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          ) : null}
        </section>

        <section className="detail-pane" aria-label="Shop details">
          {route.id ? (
            <ShopReview
              key={route.id}
              shopId={route.id}
              onClose={() => go(route.tab)}
              onReviewed={reviewed}
              onRemoved={(id) => {
                loadCounts();
                setList((l) => ({ ...l, items: l.items.filter((s) => s.id !== id), total: l.total - 1 }));
                go(route.tab);
              }}
            />
          ) : (
            <div className="empty tall">
              <strong>Select a shop</strong>
              <p className="muted">Its details, owner and catalogue appear here, with the verify and reject buttons.</p>
              {counts && route.tab === 'pending' && counts.pending > 0 ? (
                <p className="muted small">
                  {counts.pending} {counts.pending === 1 ? 'shop is' : 'shops are'} waiting. The list shows the oldest first.
                </p>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
