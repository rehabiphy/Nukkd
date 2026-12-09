import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ notice, onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      onSignedIn(await api.login(email, password));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="brand center">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <div>
            <strong>Nukkd</strong>
            <span>Admin</span>
          </div>
        </div>
        <h1>Sign in</h1>
        <p className="muted">For the Nukkd team. App accounts can't sign in here.</p>
        {notice && !error ? <div className="alert info">{notice}</div> : null}
        {error ? (
          <div className="alert danger" role="alert">
            {error}
          </div>
        ) : null}
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button type="submit" className="btn primary block" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
