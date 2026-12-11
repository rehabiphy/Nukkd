import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { ago, formatDate } from '../format.js';
import { KINDS, KIND_FOR_TARGET, REMOVE_REASONS, REPORT_REASONS, REPORT_TABS, REPORT_TARGETS } from '../labels.js';
import { useModeration } from '../moderation.jsx';
import { go, href } from '../router.js';
import { DateFilters, OwnerBlock, Pager, ReportList } from './Parts.jsx';
import StatusPill from './StatusPill.jsx';

const emptyFilters = { targetType: '', reason: '', q: '', from: '', to: '' };

// What was reported, in a line: its title, or why it is not there any more.
const targetLine = (report) => {
  if (!report.target) return 'Already deleted';
  if (report.targetType === 'conversation') return `Private chat between ${report.target.members.map((m) => m.name).join(' and ')}`;
  return report.target.title || '(no text)';
};

// The removal reason a report suggests, ready to edit.
const suggestedReason = (report) =>
  ({
    adult: REMOVE_REASONS[0],
    spam: REMOVE_REASONS[1],
    harassment: REMOVE_REASONS[2],
    scam: REMOVE_REASONS[3],
    prohibited: REMOVE_REASONS[4],
  })[report.reason] || '';

export default function ReportsPage({ tab, id, onChanged, openCount }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState({ status: 'loading', items: [], total: 0, hasMore: false });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.q.trim()), 300);
    return () => clearTimeout(timer);
  }, [filters.q]);

  const key = JSON.stringify({ tab, ...filters, q: search });
  useEffect(() => setPage(1), [key]);

  const loadList = useCallback(() => {
    let live = true;
    setList((l) => ({ ...l, status: 'loading' }));
    api
      .reports({ status: tab, ...filters, q: search, page, limit: 25 })
      .then((data) => live && setList({ status: 'ready', ...data }))
      .catch((error) => live && setList({ status: 'error', error: error.message, items: [], total: 0, hasMore: false }));
    return () => {
      live = false;
    };
  }, [key, page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(loadList, [loadList]);

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = Object.values(filters).some(Boolean);

  // After acting on a report, open queues move on to the next one.
  const acted = () => {
    onChanged();
    if (tab === 'open') {
      const index = list.items.findIndex((r) => r.id === id);
      api.reports({ status: tab, ...filters, q: search, page, limit: 25 }).then((data) => {
        setList({ status: 'ready', ...data });
        const next = data.items[index] || data.items[index - 1];
        go(['reports', tab, next?.id]);
      });
    } else {
      loadList();
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>Reports</h1>
        <p className="muted">
          What people reported from the app. Remove the content or suspend the person if it breaks the rules, or dismiss the report if
          it does not. Open reports come oldest first.
        </p>
      </header>

      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Report status">
          {REPORT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => go(['reports', t.id])}
            >
              {t.label}
              {t.id === 'open' && openCount != null ? <span className="tab-count">{openCount}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div className="filters" role="search">
        <input
          className="search"
          type="search"
          placeholder="Search what reporters wrote"
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
          aria-label="Search reports"
        />
        <select value={filters.targetType} onChange={(e) => set({ targetType: e.target.value })} aria-label="What was reported">
          <option value="">Anything reported</option>
          {Object.entries(REPORT_TARGETS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select value={filters.reason} onChange={(e) => set({ reason: e.target.value })} aria-label="Reason">
          <option value="">Any reason</option>
          {Object.entries(REPORT_REASONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <DateFilters from={filters.from} to={filters.to} onChange={set} />
        {filtered ? (
          <button type="button" className="btn ghost small" onClick={() => setFilters(emptyFilters)}>
            Clear filters
          </button>
        ) : null}
      </div>

      <div className={`split ${id ? 'has-detail' : ''}`}>
        <section className="list-pane" aria-label="Reports">
          {list.status === 'error' ? (
            <div className="empty">
              <p>{list.error}</p>
              <button type="button" className="btn ghost small" onClick={loadList}>
                Try again
              </button>
            </div>
          ) : list.status === 'loading' && list.items.length === 0 ? (
            <div className="empty">Loading reports…</div>
          ) : list.items.length === 0 ? (
            <div className="empty">
              <strong>{filtered ? 'No reports match these filters' : tab === 'open' ? 'All caught up' : 'No reports here'}</strong>
              <p className="muted">{tab === 'open' && !filtered ? 'Nobody is waiting for an answer.' : ''}</p>
            </div>
          ) : (
            <ul className="shop-list">
              {list.items.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={`shop-row ${id === r.id ? 'selected' : ''}`}
                    onClick={() => go(['reports', tab, r.id])}
                    aria-current={id === r.id ? 'true' : undefined}
                  >
                    <span className="thumb">
                      {r.target?.imageUri ? <img src={r.target.imageUri} alt="" loading="lazy" /> : <span>{(REPORT_TARGETS[r.targetType] || '?')[0]}</span>}
                    </span>
                    <span className="shop-row-body">
                      <span className="shop-row-top">
                        <span className={`reason-tag ${r.reason}`}>{REPORT_REASONS[r.reason] || r.reason}</span>
                        {tab === 'all' ? <StatusPill status={r.status} /> : null}
                        {r.openCount > 1 ? <span className="report-badge">{r.openCount} reports</span> : null}
                      </span>
                      <strong className="row-title">{targetLine(r)}</strong>
                      <span className="muted small">
                        {REPORT_TARGETS[r.targetType] || r.targetType} · by {r.reporter?.name || 'a deleted account'} · {ago(r.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.items.length ? <Pager page={page} hasMore={list.hasMore} total={list.total} onPage={setPage} /> : null}
        </section>

        <section className="detail-pane" aria-label="Report details">
          {id ? (
            <ReportDetail key={id} id={id} onClose={() => go(['reports', tab])} onActed={acted} />
          ) : (
            <div className="empty tall">
              <strong>Select a report</strong>
              <p className="muted">You will see what was reported, who reported it and why, and every other report about the same thing.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ReportDetail({ id, onClose, onActed }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [allOnTarget, setAllOnTarget] = useState(true);
  const [actionError, setActionError] = useState('');

  const load = useCallback(() => {
    api.report(id).then(setReport).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  const moderation = useModeration(() => onActed());

  const setStatus = async (status) => {
    setBusy(true);
    setActionError('');
    try {
      await api.updateReport(id, { status, note, allOnTarget: status === 'dismissed' && allOnTarget });
      onActed();
      load();
    } catch (e) {
      setActionError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="empty tall">
        <strong>{error}</strong>
        <button type="button" className="btn ghost small" onClick={onClose}>
          Close
        </button>
      </div>
    );
  }
  if (!report) {
    return <div className="empty tall">Loading report…</div>;
  }

  const kind = KIND_FOR_TARGET[report.targetType];
  const target = report.target;
  const isChat = report.targetType === 'conversation';
  // The person to suspend: the reported person, the owner of the reported
  // thing, or in a chat whoever is not the reporter.
  const people = isChat
    ? (target?.members || []).filter((m) => m.id !== report.reporter?.id)
    : kind === 'users'
      ? target
        ? [{ id: target.id, name: target.title, suspended: target.status === 'suspended' }]
        : []
      : target?.owner
        ? [target.owner]
        : [];
  const open = report.status === 'open';
  const removable = target && kind && kind !== 'users' && !(kind === 'posts' && target.status === 'removed');

  return (
    <article className="review">
      <div className="review-scroll">
        <div className="detail-bar">
          <button type="button" className="close static" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="review-body">
          <div className="title-row">
            <h2>{REPORT_REASONS[report.reason] || report.reason}</h2>
            <StatusPill status={report.status} />
          </div>
          <p className="muted">
            {REPORT_TARGETS[report.targetType] || report.targetType} reported {formatDate(report.createdAt)}
            {report.openCount > 1 ? ` · ${report.openCount} open reports about it` : ''}
          </p>
          {report.resolvedBy ? (
            <div className={`alert ${report.status === 'dismissed' ? 'info' : 'success'}`}>
              {report.status === 'dismissed' ? 'Dismissed' : `Acted on (${report.action})`} by {report.resolvedBy.name} on{' '}
              {formatDate(report.resolvedAt)}
              {report.adminNote ? `: ${report.adminNote}` : '.'}
            </div>
          ) : null}

          <h3>What the reporter wrote</h3>
          <p className="pre">{report.details || <span className="muted">Nothing beyond the reason.</span>}</p>
          <OwnerBlock owner={report.reporter} label="Reported by" />

          <h3>What was reported</h3>
          {!target ? (
            <p className="muted">It has already been deleted, by its owner or an admin.</p>
          ) : isChat ? (
            <>
              <p className="muted small">Messages are private and are not shown here. Act on the people in the chat if needed.</p>
              {target.members.map((m) => (
                <OwnerBlock key={m.id} owner={m} label={m.id === report.reporter?.id ? 'Reporter' : 'In the chat'} />
              ))}
            </>
          ) : (
            <div className="target-card">
              {target.imageUri ? (
                <a href={target.imageUri} target="_blank" rel="noreferrer" title="Open the full picture">
                  <img src={target.imageUri} alt="" />
                </a>
              ) : null}
              <div>
                <div className="title-row">
                  <strong>{target.title}</strong>
                  <StatusPill status={target.status} />
                </div>
                {target.text && target.text !== target.title ? <p className="pre">{target.text}</p> : null}
                <span className="muted small">{[...(target.meta || []), target.localityName].filter(Boolean).join(' · ')}</span>
                <a className="small" href={href(['content', kind, target.id])}>
                  Open in {KINDS[kind].label}
                </a>
              </div>
            </div>
          )}
          {target?.owner && kind !== 'users' ? <OwnerBlock owner={target.owner} label="Posted by" /> : null}

          <h3>
            Other reports about it <span className="muted small">({report.otherReports.length})</span>
          </h3>
          <ReportList reports={report.otherReports} emptyText="No one else has reported it." />
        </div>
      </div>

      <footer className="actions">
        {actionError ? (
          <div className="alert danger" role="alert">
            {actionError}
          </div>
        ) : null}
        {open ? (
          <div className="dismiss-box">
            <input
              className="search"
              placeholder="Note for other admins (optional)"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              aria-label="Note"
            />
            {report.openCount > 1 ? (
              <label className="check">
                <input type="checkbox" checked={allOnTarget} onChange={(e) => setAllOnTarget(e.target.checked)} />
                Dismiss all {report.openCount}
              </label>
            ) : null}
          </div>
        ) : null}
        <div className="action-row">
          {open ? (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setStatus('dismissed')}>
              Dismiss
            </button>
          ) : (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setStatus('open')}>
              Reopen
            </button>
          )}
          {people
            .filter((p) => !p.suspended)
            .map((p) => (
              <button key={p.id} type="button" className="btn danger-ghost" disabled={busy} onClick={() => moderation.suspend(p, '', report.id)}>
                Suspend {p.name}
              </button>
            ))}
          {removable ? (
            <button type="button" className="btn danger" disabled={busy} onClick={() => moderation.remove(kind, target, suggestedReason(report))}>
              Remove {KINDS[kind].one}
            </button>
          ) : null}
        </div>
      </footer>
      {moderation.element}
    </article>
  );
}
