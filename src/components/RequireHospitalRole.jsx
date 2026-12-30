import { Navigate } from 'react-router-dom';
import { useHospital } from '../context/useHospital';

export default function RequireHospitalRole({ roles, children }) {
  const { loading, loadError, selectedMembership } = useHospital();

  if (loading) {
    return <div className="route-loading" role="status">Loading hospital access…</div>;
  }
  if (loadError) {
    return <div className="route-loading" role="alert">{loadError}</div>;
  }
  if (!selectedMembership) {
    return <Navigate to="/select-hospital" replace />;
  }
  if (!roles.some((role) => selectedMembership.roles.includes(role))) {
    return <div className="route-loading" role="alert">You do not have permission to access this page.</div>;
  }
  return children;
}
