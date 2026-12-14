import { useEffect, useRef, useState } from 'react';

// Asks for the reason behind a removal or suspension (the owner sees it), and
// for destructive actions that cannot be undone, for DELETE typed out.
export default function ReasonDialog({
  title,
  intro,
  confirmLabel,
  reasons = [],
  reasonLabel = 'Reason (the owner is told this)',
  initialReason = '',
  typeToConfirm = null,
  onSubmit,
  onClose,
}) {
  const [reason, setReason] = useState(initialReason);
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    box.current?.querySelector('textarea')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async (e) => {
    e.preventDefault();
    if (typeToConfirm && typed.trim().toUpperCase() !== typeToConfirm) {
      setErrors({ confirm: `Type ${typeToConfirm} to confirm.` });
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await onSubmit(reason.trim(), typed.trim());
    } catch (error) {
      setErrors({ ...error.fields, ...(error.fields?.reason || error.fields?.confirm ? {} : { form: error.message }) });
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="reason-title" onSubmit={submit} ref={box}>
        <h2 id="reason-title">{title}</h2>
        {intro ? <p className="muted">{intro}</p> : null}
        {errors.form ? (
          <div className="alert danger" role="alert">
            {errors.form}
          </div>
        ) : null}
        <label className="field">
          <span>{reasonLabel}</span>
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {errors.reason ? <p className="field-error">{errors.reason}</p> : null}
        {reasons.length ? (
          <div className="reasons" aria-label="Common reasons">
            {reasons.map((text) => (
              <button key={text} type="button" className="chip" onClick={() => setReason(text)}>
                {text.replace(/\.$/, '')}
              </button>
            ))}
          </div>
        ) : null}
        {typeToConfirm ? (
          <label className="field">
            <span>
              This cannot be undone. Type <strong>{typeToConfirm}</strong> to confirm.
            </span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
        ) : null}
        {errors.confirm ? <p className="field-error">{errors.confirm}</p> : null}
        <div className="action-row">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn danger" disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
