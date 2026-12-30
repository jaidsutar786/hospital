import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function GuestRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="route-loading" role="status">Checking your session…</div>;
  }
  return user ? <Navigate to={user.is_superuser ? '/platform-admin' : '/dashboard'} replace /> : children;
}
