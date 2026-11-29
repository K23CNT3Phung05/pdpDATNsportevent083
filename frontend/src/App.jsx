import React from 'react';
import { Routes, Route } from 'react-router-dom';

// Public Pages
import HomePage from './pages/public/HomePage';
import VenuesPage from './pages/public/VenuesPage';
import TournamentsPage from './pages/public/TournamentsPage';
import TournamentDetailPage from './pages/public/TournamentDetailPage';
import NotFoundPage from './pages/public/NotFoundPage';
import NewsPage from './pages/public/NewsPage'; 
// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Admin Layout & Pages
import MainLayout from './layouts/MainLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminVenuesPage from './pages/admin/AdminVenuesPage';
import AdminTournamentsPage from './pages/admin/AdminTournamentsPage';

function App() {
  return (
    <Routes>
      {/* 1. Trang chủ và các trang công khai */}
      <Route path="/" element={<HomePage />} />
      <Route path="/venues" element={<VenuesPage />} />
      <Route path="/tournaments" element={<TournamentsPage />} />
      <Route path="/tournaments/:id" element={<TournamentDetailPage />} />
      <Route path="/news" element={<NewsPage />} />
      {/* 2. Trang xác thực tài khoản */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* 3. Khu vực Quản trị Admin (Sử dụng chung MainLayout) */}
      <Route path="/admin" element={<MainLayout />}>
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="venues" element={<AdminVenuesPage />} />
        <Route path="tournaments" element={<AdminTournamentsPage />} />
      </Route>

      {/* 4. Trang 404 Not Found khi nhập sai URL */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
