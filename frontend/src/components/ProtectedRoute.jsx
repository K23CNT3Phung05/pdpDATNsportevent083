import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { onFirstScreen } from '../utils/appStart';

/**
 * allowedRoles: only these roles may open the page.
 * blockedRoles: these roles are sent to their own home page.
 * optional: guests may open the page (used together with blockedRoles).
 */
// CN: Chan trang theo vai tro: chua dang nhap hoac sai vai tro thi khong vao duoc
export default function ProtectedRoute({ children, allowedRoles, blockedRoles, optional = false }) {
  const location = useLocation();
  const { isAuthenticated, role, homePath } = useAuth();

  if (!isAuthenticated) {
    if (optional) return children;
    // Just started the app (browser or computer turned on): open the home page, not the sign-in form.
    if (onFirstScreen(location.pathname)) return <Navigate to="/" replace />;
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
