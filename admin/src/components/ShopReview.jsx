import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { REJECT_REASONS, ago, categoryLabel, formatDate, formatPrice, hoursLines, initials } from '../format.js';
import { useModeration } from '../moderation.jsx';
import StatusPill from './StatusPill.jsx';

// One shop with everything needed to decide, and the verify / reject actions.
export default function ShopReview({ shopId, onClose, onReviewed, onRemoved }) {
  const [shop, setShop] = useState(null);
  const [error, setError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  // Removing deletes the shop for good (see moderation.jsx).
  const moderation = useModeration(() => onRemoved(shopId));

  useEffect(() => {
    let live = true;
    api
      .shop(shopId)
      .then((data) => live && setShop(data))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [shopId]);

  const decide = async (status) => {
    setActionError('');
    setNoteError('');
    setBusy(true);
    try {
      const updated = await api.reviewShop(shopId, status, status === 'rejected' ? note : '');
      setShop((s) => ({ ...s, ...updated }));
      setRejecting(false);
      setNote('');
      onReviewed(updated);
    } catch (e) {
      if (e.fields?.note) setNoteError(e.fields.note);
      else setActionError(e.message);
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
  if (!shop) {
    return <div className="empty tall">Loading shop…</div>;
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}`;
  const status = shop.verification;
  const photos = shop.photos?.length ? shop.photos : shop.coverUri ? [shop.coverUri] : [];

  return (
    <article className="review">
      <div className="review-scroll">
        <div className="cover">
          {shop.coverUri ? (
            <a href={shop.coverUri} target="_blank" rel="noreferrer" title="Open the full photo">
              <img src={shop.coverUri} alt={`${shop.name} cover`} />
            </a>
          ) : (
            <div className="cover-empty">No cover photo</div>
          )}
          <button type="button" className="close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="review-body">
          <div className="title-row">
            <h2>{shop.name}</h2>
            <StatusPill status={status} />
          </div>
          <p className="muted">
            {categoryLabel(shop.category)} · {shop.localityName} · registered {formatDate(shop.createdAt)}
          </p>

          {status === 'verified' && shop.verifiedAt ? (
            <div className="alert success">
              Verified {formatDate(shop.verifiedAt)}
              {shop.reviewedBy ? ` by ${shop.reviewedBy.name}` : ''}.
            </div>
          ) : null}
          {shop.verificationNote && status !== 'verified' ? (
            <div className={`alert ${status === 'rejected' ? 'danger' : 'warning'}`}>
              <strong>{status === 'rejected' ? 'Rejected' : 'Rejected before, now edited by the owner'}</strong>
              {shop.reviewedBy ? ` by ${shop.reviewedBy.name}` : ''}: {shop.verificationNote}
            </div>
          ) : null}

          <h3>About</h3>
          <p className="pre">{shop.description}</p>

          <h3>
            Photos <span className="muted small">({photos.length})</span>
          </h3>
          {photos.length ? (
            <div className="photo-strip">
              {photos.map((uri, index) => (
                <a key={`${index}-${uri}`} href={uri} target="_blank" rel="noreferrer" title={`Open photo ${index + 1}`}>
                  <img src={uri} alt={`${shop.name} photo ${index + 1}`} loading="lazy" />
                  {index === 0 ? <span className="photo-tag">Cover</span> : null}
                </a>
              ))}
            </div>
          ) : (
            <p className="muted">No photos yet.</p>
          )}

          <dl className="facts">
            <dt>Address</dt>
            <dd>
              {shop.address}{' '}
              <a href={mapsUrl} target="_blank" rel="noreferrer">
                Open in Maps
              </a>
            </dd>
            <dt>Hours</dt>
            <dd>
              {hoursLines(shop).map((line) => (
                <div key={line}>{line}</div>
              ))}
            </dd>
            <dt>Contact</dt>
            <dd>
              {shop.contactPreferences?.inAppMessages !== false ? 'Messages in the app' : 'No messages'}
              {shop.contactPreferences?.showPhone ? ' · shows phone number' : ''}
            </dd>
            <dt>Last change</dt>
            <dd>{ago(shop.updatedAt)}</dd>
          </dl>

          <h3>Owner</h3>
          {shop.owner ? (
            <div className="owner">
              {shop.owner.avatarUri ? <img className="avatar" src={shop.owner.avatarUri} alt="" /> : <span className="avatar">{initials(shop.owner.name)}</span>}
              <div>
                <strong>{shop.owner.name}</strong>
                <span className="muted small">
                  {[shop.owner.email, shop.owner.phone].filter(Boolean).join(' · ') || 'No contact details'}
                </span>
                {shop.owner.joinedAt ? <span className="muted small">On Nukkd since {formatDate(shop.owner.joinedAt)}</span> : null}
              </div>
            </div>
          ) : (
            <p className="muted">The owner's account no longer exists.</p>
          )}

          <h3>
            Catalogue <span className="muted small">({shop.products?.length || 0})</span>
          </h3>
          {shop.products?.length ? (
            <ul className="products">
              {shop.products.map((p) => (
                <li key={p.id}>
                  {p.imageUri ? <img src={p.imageUri} alt="" loading="lazy" /> : <span className="product-empty" />}
                  <span>
                    <strong>{p.name}</strong>
                    <span className="muted small">
                      {formatPrice(p.price)}
                      {p.unit ? ` / ${p.unit}` : ''}
                      {p.inStock === false ? ' · out of stock' : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No items yet.</p>
          )}
        </div>
      </div>

      <footer className="actions">
        {actionError ? (
          <div className="alert danger" role="alert">
            {actionError}
          </div>
        ) : null}
        {rejecting ? (
          <div className="reject-box">
            <label className="field">
              <span>Why is it rejected? The owner sees this and has to fix it.</span>
              <textarea
                rows={3}
                maxLength={300}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setNoteError('');
                }}
                placeholder="e.g. The address is incomplete. Add the building and street."
                autoFocus
              />
            </label>
            {noteError ? <p className="field-error">{noteError}</p> : null}
            <div className="reasons" aria-label="Common reasons">
              {REJECT_REASONS.map((reason) => (
                <button key={reason} type="button" className="chip" onClick={() => setNote(reason)}>
                  {reason.split('.')[0]}
                </button>
              ))}
            </div>
            <div className="action-row">
              <button type="button" className="btn ghost" onClick={() => setRejecting(false)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="btn danger" onClick={() => decide('rejected')} disabled={busy}>
                {busy ? 'Saving…' : 'Reject and notify owner'}
              </button>
            </div>
          </div>
        ) : (
          <div className="action-row">
            <button type="button" className="btn ghost" onClick={() => moderation.remove('shops', shop)} disabled={busy}>
              Remove shop
            </button>
            {status !== 'rejected' ? (
              <button type="button" className="btn danger-ghost" onClick={() => setRejecting(true)} disabled={busy}>
                {status === 'verified' ? 'Remove verification' : 'Reject'}
              </button>
            ) : (
              <button type="button" className="btn ghost" onClick={() => setRejecting(true)} disabled={busy}>
                Change reason
              </button>
            )}
            {status !== 'verified' ? (
              <button type="button" className="btn primary" onClick={() => decide('verified')} disabled={busy}>
                {busy ? 'Saving…' : 'Verify shop'}
              </button>
            ) : null}
          </div>
        )}
      </footer>
      {moderation.element}
    </article>
  );
}
