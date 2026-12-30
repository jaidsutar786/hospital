import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { acceptStaffInvitation } from '../services/staff';
import { getApiError } from '../services/auth';

export default function InvitationActivation() {
  const [searchParams] = useSearchParams();
  const invitationId = searchParams.get('invitation_id') || '';
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  const activate = async (event) => {
    event.preventDefault();
    setError('');
    if (password && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await acceptStaffInvitation({
        invitation_id: invitationId,
        token,
        ...(password ? { new_password: password } : {}),
      });
      setComplete(true);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="static-eyebrow">MEDIRECORD STAFF INVITATION</p>
        <h1>{complete ? 'Access activated' : 'Join your hospital team'}</h1>
        {complete ? (
          <>
            <p className="auth-description">Your hospital membership is active. Sign in with your email or username.</p>
            <Link className="auth-submit auth-submit-link" to="/login">Go to sign in</Link>
          </>
        ) : !invitationId || !token ? (
          <p className="auth-error" role="alert">This invitation link is incomplete. Ask your hospital administrator to send a new one.</p>
        ) : (
          <>
            <p className="auth-description">If this is your first MediRecord account, set a password below. Existing account holders can leave the password fields blank and sign in with their current password.</p>
            <form className="auth-form" onSubmit={activate}>
              <label className="auth-field">
                <span>New password <small>(new accounts only)</small></span>
                <input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
              <label className="auth-field">
                <span>Confirm new password</span>
                <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
              </label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? 'Activating…' : 'Activate hospital access'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
