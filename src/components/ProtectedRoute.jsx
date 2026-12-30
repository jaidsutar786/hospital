import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="route-loading" role="status">Checking your session…</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (allowedRoles?.length && !allowedRoles.includes(user.role)) {
    return <div className="route-loading" role="alert">You do not have access to this page.</div>;
  }
  return children;
}
