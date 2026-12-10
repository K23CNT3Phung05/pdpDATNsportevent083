import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * allowedRoles: only these roles may open the page.
 * blockedRoles: these roles are sent to their own home page.
 * optional: guests may open the page (used together with blockedRoles).
 */
export default function ProtectedRoute({ children, allowedRoles, blockedRoles, optional = false }) {
  const location = useLocation();
  const { isAuthenticated, role, homePath } = useAuth();

  if (!isAuthenticated) {
    if (optional) return children;
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return <Navigate to={homePath} replace />;
  }

  if (blockedRoles && blockedRoles.includes(role)) {
    return <Navigate to={homePath} replace />;
  }

  return children;
}
