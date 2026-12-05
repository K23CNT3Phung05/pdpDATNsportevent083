import React from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import HomePage from './pages/public/HomePage';
import VenuesPage from './pages/public/VenuesPage';
import VenueDetailPage from './pages/public/VenueDetailPage';
import TournamentsPage from './pages/public/TournamentsPage';
import TournamentDetailPage from './pages/public/TournamentDetailPage';
import NewsPage from './pages/public/NewsPage';
import ShopPage from './pages/public/ShopPage';
import NotFoundPage from './pages/public/NotFoundPage';

// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Role Dashboards
import CustomerDashboardPage from './pages/roles/CustomerDashboardPage';
import OwnerDashboardPage from './pages/roles/OwnerDashboardPage';
import OrganizerDashboardPage from './pages/roles/OrganizerDashboardPage';

// Admin Layout & Pages
import MainLayout from './layouts/MainLayout';
import PublicLayout from './layouts/PublicLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminVenuesPage from './pages/admin/AdminVenuesPage';
import AdminTournamentsPage from './pages/admin/AdminTournamentsPage';
import AdminManagementPage from './pages/admin/AdminManagementPage';

function App() {
  return (
    <Routes>
      {/* 1. Trang chủ và các trang công khai */}
      <Route path="/" element={<HomePage />} />
      <Route element={<PublicLayout />}>
        <Route path="/venues" element={<VenuesPage />} />
        <Route path="/venues/:id" element={<VenueDetailPage />} />
        <Route path="/tournaments" element={<TournamentsPage />} />
        <Route path="/tournaments/:id" element={<TournamentDetailPage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route
          path="/profile"
          element={<ProtectedRoute><CustomerDashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/my-bookings"
          element={<ProtectedRoute><CustomerDashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/owner/dashboard"
          element={<ProtectedRoute allowedRoles={['OWNER', 'ADMIN']}><OwnerDashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/organizer/dashboard"
          element={<ProtectedRoute allowedRoles={['ORGANIZER', 'ADMIN']}><OrganizerDashboardPage /></ProtectedRoute>}
        />
      </Route>

      {/* 2. Trang xác thực tài khoản */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* 4. Khu vực Quản trị Admin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="venues" element={<AdminVenuesPage />} />
        <Route path="tournaments" element={<AdminTournamentsPage />} />
        <Route path="management" element={<AdminManagementPage />} />
      </Route>

      {/* 5. Trang 404 Not Found */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
