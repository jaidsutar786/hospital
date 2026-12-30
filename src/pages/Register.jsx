import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell';
import FormField from '../components/auth/FormField';
import { useAuth } from '../context/AuthContext';
import { getApiError } from '../services/auth';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    full_name: '',
    username: '',
    email: '',
    mobile: '',
    password: '',
    confirm_password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (values.password !== values.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        full_name: values.full_name,
        username: values.username,
        email: values.email,
        mobile: values.mobile,
        password: values.password,
      });
      navigate('/login', { replace: true, state: { registrationComplete: true } });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="GET STARTED"
      title="Create your account"
      description="Set up your MediRecord sign-in. Hospital registration is a separate, reviewed step."
      footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <FormField id="full_name" label="Full name" autoComplete="name" value={values.full_name} onChange={update('full_name')} required />
        <FormField id="username" label="Username" autoComplete="username" minLength={3} value={values.username} onChange={update('username')} required />
        <FormField id="email" label="Email address" type="email" autoComplete="email" value={values.email} onChange={update('email')} required />
        <FormField id="mobile" label="Mobile number" type="tel" autoComplete="tel" value={values.mobile} onChange={update('mobile')} required />
        <FormField id="password" label="Password" type="password" autoComplete="new-password" minLength={8} value={values.password} onChange={update('password')} required />
        <FormField id="confirm_password" label="Confirm password" type="password" autoComplete="new-password" value={values.confirm_password} onChange={update('confirm_password')} required />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
