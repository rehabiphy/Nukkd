import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, formatPrice } from '../format.js';
import { KINDS, POST_TYPES } from '../labels.js';
import { useModeration } from '../moderation.jsx';
import { href } from '../router.js';
import { ItemRow, OwnerBlock, ReportList } from './Parts.jsx';
import StatusPill from './StatusPill.jsx';

const when = (ms) =>
  ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

// The kind's own facts and related items.
function KindDetails({ kind, item }) {
  const d = item.details || {};
  if (kind === 'posts') {
    return (
      <>
        <dl className="facts">
          <dt>Kind</dt>
          <dd>{POST_TYPES[d.postType] || d.postType}</dd>
          <dt>Likes</dt>
          <dd>{d.likeCount}</dd>
          {d.group ? (
            <>
              <dt>Group</dt>
              <dd>
                <a href={href(['content', 'groups', d.group.id])}>{d.group.name}</a>
              </dd>
            </>
          ) : null}
        </dl>
        {d.pollOptions?.length ? (
          <>
            <h3>Poll options</h3>
            <ul className="plain">
              {d.pollOptions.map((o) => (
                <li key={o.id}>{o.label}</li>
              ))}
            </ul>
          </>
        ) : null}
        <h3>
          Comments <span className="muted small">({d.comments?.length || 0})</span>
        </h3>
        {d.comments?.length ? (
          <ul className="shop-list nested">
            {d.comments.map((c) => (
              <li key={c.id}>
                <ItemRow item={c} showStatus={false} onSelect={() => (window.location.hash = href(['content', 'comments', c.id]).slice(1))} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No comments.</p>
        )}
      </>
    );
  }
  if (kind === 'comments') {
    return (
      <>
        <h3>On this post</h3>
        {d.post ? (
          <ItemRow item={d.post} onSelect={() => (window.location.hash = href(['content', 'posts', d.post.id]).slice(1))} />
        ) : (
          <p className="muted">The post no longer exists.</p>
        )}
      </>
    );
  }
  if (kind === 'listings') {
    return (
      <>
        <Photos photos={d.images} />
        <dl className="facts">
          <dt>Price</dt>
          <dd>
            {formatPrice(d.price)}
            {d.negotiable ? ' · negotiable' : ''}
          </dd>
          <dt>Condition</dt>
          <dd>{d.condition || 'Not given'}</dd>
        </dl>
      </>
    );
  }
  if (kind === 'shops') {
    return (
      <>
        <Photos photos={d.photos} />
        <dl className="facts">
          <dt>Address</dt>
          <dd>{d.address}</dd>
          <dt>Catalogue</dt>
          <dd>{d.productCount} items</dd>
          {d.verificationNote ? (
            <>
              <dt>Rejected for</dt>
              <dd>{d.verificationNote}</dd>
            </>
          ) : null}
        </dl>
        <p>
          <a href={href(['shops', 'all', item.id])}>Open in Shop verification</a> to see the catalogue and verify or reject it.
        </p>
      </>
    );
  }
  if (kind === 'activities') {
    return (
      <dl className="facts">
        <dt>When</dt>
        <dd>
          {when(d.startAt)} – {when(d.endAt)}
        </dd>
        <dt>Venue</dt>
        <dd>
          {d.venue || 'Not given'}
          {d.address ? <div className="muted small">{d.address}</div> : null}
        </dd>
        <dt>Going</dt>
        <dd>
          {d.goingCount} of {d.capacity}
        </dd>
        <dt>Fee</dt>
        <dd>{d.fee ? formatPrice(d.fee) : 'Free'}</dd>
      </dl>
    );
  }
  if (kind === 'groups') {
    return (
      <>
        <dl className="facts">
          <dt>Members</dt>
          <dd>{d.memberCount}</dd>
        </dl>
        <h3>Latest posts</h3>
        {d.posts?.length ? (
          <ul className="shop-list nested">
            {d.posts.map((p) => (
              <li key={p.id}>
                <ItemRow item={p} onSelect={() => (window.location.hash = href(['content', 'posts', p.id]).slice(1))} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No posts yet.</p>
        )}
      </>
    );
  }
  if (kind === 'users') {
    const a = d.account || {};
    const c = d.counts || {};
    const theirs = (target, label, count) => (
      <li>
        <a href={href(['content', target], { owner: item.id, ownerName: item.title })}>
          {count} {label}
        </a>
      </li>
    );
    return (
      <>
        {a.suspendedAt ? (
          <div className="alert danger">
            Suspended {formatDate(a.suspendedAt)}: {a.suspendedReason}
          </div>
        ) : null}
        <dl className="facts">
          <dt>Email</dt>
          <dd>{a.email || 'None'}</dd>
          <dt>Phone</dt>
          <dd>{a.phone || 'None'}</dd>
          <dt>Signs in with</dt>
          <dd>
            {a.signIn}
            {a.verified ? '' : ' · not verified'}
          </dd>
          <dt>City</dt>
          <dd>{[a.city, a.state].filter(Boolean).join(', ') || 'Not set'}</dd>
          <dt>Joined</dt>
          <dd>{formatDate(a.joinedAt)}</dd>
        </dl>
        <h3>What they posted</h3>
        <ul className="link-grid">
          {theirs('posts', 'posts', c.posts)}
          {theirs('comments', 'comments', c.comments)}
          {theirs('listings', 'listings', c.listings)}
          {theirs('shops', 'shops', c.shops)}
          {theirs('activities', 'activities', c.activities)}
          {theirs('groups', 'groups', c.groups)}
        </ul>
        <p className="muted small">
          Reported {c.reportsAgainst} {c.reportsAgainst === 1 ? 'time' : 'times'} as a person · sent {c.reportsMade}{' '}
          {c.reportsMade === 1 ? 'report' : 'reports'}
        </p>
      </>
    );
  }
  return null;
}

function Photos({ photos }) {
  if (!photos?.length) return null;
  return (
    <>
      <h3>
        Photos <span className="muted small">({photos.length})</span>
      </h3>
      <div className="photo-strip">
        {photos.map((uri, index) => (
          <a key={`${index}-${uri}`} href={uri} target="_blank" rel="noreferrer" title={`Open photo ${index + 1}`}>
            <img src={uri} alt={`Photo ${index + 1}`} loading="lazy" />
          </a>
        ))}
      </div>
    </>
  );
}

// One item: what it is, who posted it, its reports, and remove / restore /
// suspend actions.
export default function ContentDetail({ kind, id, onClose, onChanged }) {
  const config = KINDS[kind];
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    let live = true;
    api
      .item(kind, id)
      .then((data) => live && setItem(data))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [kind, id]);

  useEffect(load, [load]);

  const moderation = useModeration((what, result) => {
    onChanged(result);
    if (result.removed) {
      setItem((current) => ({ ...current, ...result, gone: kind !== 'posts' }));
      setNotice(kind === 'posts' ? 'Post removed. The author has been told why.' : `${config.one[0].toUpperCase()}${config.one.slice(1)} deleted. The owner has been told why.`);
      if (kind === 'posts') load();
    } else {
      setNotice(what === 'suspend' ? 'Account suspended.' : 'Done.');
      load();
    }
  });

  const quick = async (action, message) => {
    setBusy(true);
    setNotice('');
    try {
      const row = await action();
      onChanged(row);
      setNotice(message);
      load();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="empty tall">
        <strong>{error}</strong>
        <p className="muted">It may have been deleted.</p>
        <button type="button" className="btn ghost small" onClick={onClose}>
          Close
        </button>
      </div>
    );
  }
  if (!item) {
    return <div className="empty tall">Loading…</div>;
  }

  const owner = kind === 'users' ? null : item.owner;
  const user = kind === 'users' ? { id: item.id, name: item.title, suspended: item.status === 'suspended' } : null;
  const openReports = (item.reports || []).filter((r) => r.status === 'open');

  return (
    <article className="review">
      <div className="review-scroll">
        {item.imageUri && kind !== 'users' ? (
          <div className="cover">
            <a href={item.imageUri} target="_blank" rel="noreferrer" title="Open the full picture">
              <img src={item.imageUri} alt="" />
            </a>
            <button type="button" className="close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        ) : (
          <div className="detail-bar">
            <button type="button" className="close static" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        )}

        <div className="review-body">
          {notice ? (
            <div className={`alert ${item.gone ? 'danger' : 'info'}`} role="status">
              {notice}
            </div>
          ) : null}
          <div className="title-row">
            <h2>{kind === 'users' ? item.title : `${config.one[0].toUpperCase()}${config.one.slice(1)}`}</h2>
            <StatusPill status={item.gone ? 'deleted' : item.status} />
          </div>
          <p className="muted">
            {[...(item.meta || []), item.localityName, `added ${formatDate(item.createdAt)}`].filter(Boolean).join(' · ')}
          </p>
          {openReports.length ? (
            <div className="alert warning">
              {openReports.length} open {openReports.length === 1 ? 'report' : 'reports'} about this. Acting on it closes them.
            </div>
          ) : null}
          {kind === 'posts' && item.details?.removedReason ? (
            <div className="alert danger">
              Removed {formatDate(item.details.removedAt)}
              {item.details.removedBy ? ` by ${item.details.removedBy.name}` : ''}: {item.details.removedReason}
            </div>
          ) : null}

          {kind !== 'users' ? (
            <>
              {kind === 'listings' || kind === 'shops' || kind === 'activities' || kind === 'groups' ? <h3>{item.title}</h3> : null}
              <p className="pre">{item.text || <span className="muted">(no text)</span>}</p>
            </>
          ) : item.text ? (
            <>
              <h3>Bio</h3>
              <p className="pre">{item.text}</p>
            </>
          ) : null}

          {kind !== 'users' ? (
            <>
              <h3>Owner</h3>
              <OwnerBlock owner={owner} />
            </>
          ) : null}

          <KindDetails kind={kind} item={item} />

          <h3>
            Reports <span className="muted small">({item.reports?.length || 0})</span>
          </h3>
          <ReportList reports={item.reports} />
        </div>
      </div>

      {!item.gone ? (
        <footer className="actions">
          <div className="action-row">
            {kind === 'users' ? (
              <>
                <button type="button" className="btn danger-ghost" disabled={busy} onClick={() => moderation.deleteUser(user)}>
                  Delete account
                </button>
                {user.suspended ? (
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busy}
                    onClick={() => quick(() => api.unsuspend(user.id), 'Account restored. They can sign in again and their content shows again.')}
                  >
                    Restore account
                  </button>
                ) : (
                  <button type="button" className="btn danger" disabled={busy} onClick={() => moderation.suspend(user)}>
                    Suspend account
                  </button>
                )}
              </>
            ) : (
              <>
                {owner && !owner.suspended ? (
                  <button type="button" className="btn danger-ghost" disabled={busy} onClick={() => moderation.suspend(owner)}>
                    Suspend owner
                  </button>
                ) : null}
                {kind === 'posts' && item.status === 'removed' ? (
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busy}
                    onClick={() => quick(() => api.restorePost(item.id), 'Post restored. Everyone can see it again.')}
                  >
                    Restore post
                  </button>
                ) : (
                  <button type="button" className="btn danger" disabled={busy} onClick={() => moderation.remove(kind, item)}>
                    Remove {config.one}
                  </button>
                )}
              </>
            )}
          </div>
        </footer>
      ) : null}
      {moderation.element}
    </article>
  );
}
