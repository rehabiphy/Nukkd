import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { ago } from '../format.js';
import { REFERRAL_TABS } from '../labels.js';
import { go, href } from '../router.js';
import { Pager } from './Parts.jsx';
import ReasonDialog from './ReasonDialog.jsx';
import StatusPill from './StatusPill.jsx';

// Refer & Grow: referrals held as suspicious wait here. Approving makes one
// count towards the inviter's badges and the leaderboard; rejecting means it
// does not (the two stay friends in the app).
export default function ReferralsPage({ tab, onChanged }) {
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: 'loading', items: [], total: 0, hasMore: false, counts: null });
  const [rejecting, setRejecting] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => setPage(1), [tab]);

  const load = useCallback(() => {
    let live = true;
    setList((l) => ({ ...l, status: 'loading' }));
    api
      .referrals({ status: tab, page })
      .then((data) => live && setList({ status: 'ready', ...data }))
      .catch((error) => live && setList({ status: 'error', error: error.message, items: [], total: 0, hasMore: false, counts: null }));
    return () => {
      live = false;
    };
  }, [tab, page]);

  useEffect(load, [load]);

  // A decided referral leaves the queue it was in.
  const decided = (row) => {
    setList((l) => {
      const leaves = tab !== 'all' && row.status !== tab;
      return {
        ...l,
        items: leaves ? l.items.filter((r) => r.id !== row.id) : l.items.map((r) => (r.id === row.id ? row : r)),
        total: leaves ? l.total - 1 : l.total,
      };
    });
    onChanged();
  };

  const approve = async (row) => {
    setBusyId(row.id);
    setNotice(null);
    try {
      const updated = await api.reviewReferral(row.id, 'approve');
      decided(updated);
      setNotice({ tone: 'success', text: `Approved. It now counts for ${updated.referrer?.name || 'the inviter'}.` });
    } catch (error) {
      setNotice({ tone: 'danger', text: error.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Referral review</h1>
          <p className="muted">
            A referral counts once the new member completes their profile and posts, comments, lists, hosts, RSVPs, reviews or opens a shop.
            Ones that look suspicious wait here. Badges are recognition only.
          </p>
        </div>
      </header>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Referral status">
          {REFERRAL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => go(['referrals', t.id])}
            >
              {t.label}
              {list.counts ? <span className="tab-count">{list.counts[t.id] || 0}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {notice ? (
        <div className={`alert ${notice.tone}`} role="status">
          {notice.text}
        </div>
      ) : null}

      <section className="list-pane grow" aria-label="Referrals">
        {list.status === 'error' ? (
          <div className="empty">
            <p>{list.error}</p>
            <button type="button" className="btn ghost small" onClick={load}>
              Try again
            </button>
          </div>
        ) : list.status === 'loading' && !list.items.length ? (
          <div className="empty">Loading referrals…</div>
        ) : !list.items.length ? (
          <div className="empty">
            <strong>{tab === 'held' ? 'All caught up' : 'No referrals here'}</strong>
            <p className="muted">{tab === 'held' ? 'No referral is waiting for a decision.' : ''}</p>
          </div>
        ) : (
          <ul className="referral-list">
            {list.items.map((row) => (
              <li key={row.id} className="referral-row">
                <div className="referral-main">
                  <div className="referral-people">
                    <Person person={row.referrer} />
                    <span className="muted" aria-hidden="true">
                      →
                    </span>
                    <Person person={row.referred} />
                    <StatusPill status={row.status} />
                  </div>
                  <p className="muted small">
                    Code {row.code || '—'} · joined {ago(row.createdAt)}
                    {row.status === 'pending' ? ' · not active yet' : ''}
                    {row.qualifiedAt ? ` · active ${ago(row.qualifiedAt)}` : ''}
                    {row.reviewedAt ? ` · ${row.status === 'successful' ? 'approved' : 'rejected'} by ${row.reviewer} ${ago(row.reviewedAt)}` : ''}
                  </p>
                  {row.holdReason && row.status === 'held' ? <p className="referral-reason">Held: {row.holdReason}</p> : null}
                  {row.reviewNote ? <p className="muted small">“{row.reviewNote}”</p> : null}
                </div>
                <div className="referral-actions">
                  {['held', 'rejected'].includes(row.status) ? (
                    <button type="button" className="btn primary small" disabled={busyId === row.id} onClick={() => approve(row)}>
                      Approve
                    </button>
                  ) : null}
                  {['held', 'pending', 'successful'].includes(row.status) ? (
                    <button type="button" className="btn danger-ghost small" disabled={busyId === row.id} onClick={() => setRejecting(row)}>
                      Reject
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {list.items.length ? <Pager page={page} hasMore={list.hasMore} total={list.total} onPage={setPage} /> : null}
      </section>

      {rejecting ? (
        <ReasonDialog
          title="Reject this referral?"
          intro={`It will not count for ${rejecting.referrer?.name || 'the inviter'}. The two stay friends in the app.`}
          reasonLabel="Reason (kept in the activity log)"
          confirmLabel="Reject referral"
          reasons={['Same person on two accounts.', 'Account made only to earn a badge.', 'No real activity on Nukkd.']}
          onClose={() => setRejecting(null)}
          onSubmit={async (reason) => {
            const updated = await api.reviewReferral(rejecting.id, 'reject', reason);
            setRejecting(null);
            decided(updated);
            setNotice({ tone: 'success', text: 'Rejected. It no longer counts.' });
          }}
        />
      ) : null}
    </div>
  );
}

const Person = ({ person }) =>
  person ? (
    <a className="referral-person" href={href(['content', 'users', person.id])}>
      <strong>{person.name}</strong>
      <span className="muted small">{person.email}</span>
      {person.suspended ? <span className="pill danger">Suspended</span> : null}
    </a>
  ) : (
    <span className="muted">Deleted account</span>
  );
