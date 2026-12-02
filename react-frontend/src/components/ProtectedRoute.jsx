import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import MobileOnlyAccess from './MobileOnlyAccess';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="loading" role="status">Connecting to TrafficGuard…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!['admin', 'cashier', 'driver', 'officer'].includes(user.role)) return <MobileOnlyAccess />;
  return <Outlet />;
}
