import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import FormField from '../components/auth/FormField';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/auth';

export default function ResetPassword() {
  const { confirmPasswordReset } = useAuth();
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordReset({ uid, token, new_password: password });
      setComplete(true);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title={complete ? 'Password updated' : 'Choose a new password'}
      description={complete ? 'Your password has been reset. You can sign in now.' : 'Use a new, strong password for your account.'}
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {!complete && (!uid || !token) ? (
        <p className="auth-error" role="alert">This reset link is incomplete. Request a new one.</p>
      ) : !complete && (
        <form className="auth-form" onSubmit={handleSubmit}>
          <FormField id="password" label="New password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <FormField id="confirm_password" label="Confirm new password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
