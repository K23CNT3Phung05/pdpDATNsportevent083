import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ children, allowedRoles }) {
  const location = useLocation();
  const token = localStorage.getItem('token');
  const role = (localStorage.getItem('role') || '').replace(/^ROLE_/, '').toUpperCase();

  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const roleHome = {
      ADMIN: '/admin/dashboard',
      OWNER: '/owner/dashboard',
      ORGANIZER: '/organizer/dashboard',
    }[role] || '/';
    return <Navigate to={roleHome} replace />;
  }

  return children;
}
