import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import FormField from '../components/auth/FormField';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/auth';

export default function Login() {
  const { login, sessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const registrationComplete = location.state?.registrationComplete;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const account = await login(identifier, password);
      navigate(
        location.state?.from?.pathname || (account.is_superuser ? '/platform-admin' : '/dashboard'),
        { replace: true },
      );
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to your healthcare workspace."
      footer={<>New to MediRecord? <Link to="/register">Create an account</Link></>}
    >
      {registrationComplete && <p className="auth-success" role="status">Account created. You can sign in now.</p>}
      {sessionError && <p className="auth-error" role="alert">{sessionError}</p>}
      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField
          id="identifier"
          label="Email or username"
          autoComplete="username"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          required
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <div className="auth-inline-link"><Link to="/forgot-password">Forgot password?</Link></div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
