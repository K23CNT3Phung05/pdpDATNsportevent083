import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute';
import AppEffects from './components/AppEffects';
import { PageLoader } from './components/ui';
import PublicLayout from './layouts/PublicLayout';

// Pages are loaded on demand so the first screen downloads only what it needs.
const HomePage = lazy(() => import('./pages/public/HomePage'));
const VenuesPage = lazy(() => import('./pages/public/VenuesPage'));
const VenueDetailPage = lazy(() => import('./pages/public/VenueDetailPage'));
const TournamentsPage = lazy(() => import('./pages/public/TournamentsPage'));
const TournamentDetailPage = lazy(() => import('./pages/public/TournamentDetailPage'));
const NewsPage = lazy(() => import('./pages/public/NewsPage'));
const NewsDetailPage = lazy(() => import('./pages/public/NewsDetailPage'));
const ShopPage = lazy(() => import('./pages/public/ShopPage'));
const PickupPage = lazy(() => import('./pages/public/PickupPage'));
const NotFoundPage = lazy(() => import('./pages/public/NotFoundPage'));
const VnPayReturnPage = lazy(() => import('./pages/public/VnPayReturnPage'));

const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));

const CustomerDashboardPage = lazy(() => import('./pages/roles/CustomerDashboardPage'));
const OrganizerDashboardPage = lazy(() => import('./pages/roles/OrganizerDashboardPage'));
const PartnerRequestPage = lazy(() => import('./pages/roles/PartnerRequestPage'));
const RewardsPage = lazy(() => import('./pages/roles/RewardsPage'));

const OwnerLayout = lazy(() => import('./pages/owner/OwnerLayout'));
const OwnerOverviewPage = lazy(() => import('./pages/owner/OwnerOverviewPage'));
const OwnerBookingsPage = lazy(() => import('./pages/owner/OwnerBookingsPage'));
const OwnerVenuesPage = lazy(() => import('./pages/owner/OwnerVenuesPage'));
const OwnerVenueDetailPage = lazy(() => import('./pages/owner/OwnerVenueDetailPage'));
const OwnerRevenuePage = lazy(() => import('./pages/owner/OwnerRevenuePage'));
const OwnerOrdersPage = lazy(() => import('./pages/owner/OwnerOrdersPage'));
const OwnerProfilePage = lazy(() => import('./pages/owner/OwnerProfilePage'));
const OwnerRentalsPage = lazy(() => import('./pages/owner/OwnerRentalsPage'));
const OwnerFeedbackPage = lazy(() => import('./pages/owner/OwnerFeedbackPage'));
const OwnerCheckInPage = lazy(() => import('./pages/owner/OwnerCheckInPage'));
const OwnerProductsPage = lazy(() => import('./pages/owner/OwnerProductsPage'));

const MainLayout = lazy(() => import('./layouts/MainLayout'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminRoleRequestsPage = lazy(() => import('./pages/admin/AdminRoleRequestsPage'));
const AdminVenuesPage = lazy(() => import('./pages/admin/AdminVenuesPage'));
const AdminOwnersPage = lazy(() => import('./pages/admin/AdminOwnersPage'));
const AdminVouchersPage = lazy(() => import('./pages/admin/AdminVouchersPage'));
const AdminTournamentsPage = lazy(() => import('./pages/admin/AdminTournamentsPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminManagementPage = lazy(() => import('./pages/admin/AdminManagementPage'));
const AdminComplaintsPage = lazy(() => import('./pages/admin/AdminComplaintsPage'));
const AccountPage = lazy(() => import('./pages/roles/AccountPage'));

// Booking, buying, rewards and partner sign-up are the customer's own features.
const CUSTOMER = ['CUSTOMER'];

export default function App() {
  return (
    <>
      <AppEffects />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/venues" element={<VenuesPage />} />
            <Route path="/venues/:id" element={<VenueDetailPage />} />
            <Route path="/tournaments" element={<TournamentsPage />} />
            <Route path="/tournaments/:id" element={<TournamentDetailPage />} />
            <Route path="/shop" element={<ProtectedRoute optional blockedRoles={['ORGANIZER']}><ShopPage /></ProtectedRoute>} />
            <Route path="/ghep-keo" element={<PickupPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/payment/vnpay-return" element={<VnPayReturnPage />} />
            <Route path="/news/:id" element={<NewsDetailPage />} />
            <Route path="/profile" element={<ProtectedRoute allowedRoles={CUSTOMER}><CustomerDashboardPage /></ProtectedRoute>} />
            <Route path="/my-bookings" element={<ProtectedRoute allowedRoles={CUSTOMER}><CustomerDashboardPage /></ProtectedRoute>} />
            <Route path="/partner" element={<ProtectedRoute allowedRoles={CUSTOMER}><PartnerRequestPage /></ProtectedRoute>} />
            <Route path="/rewards" element={<ProtectedRoute allowedRoles={CUSTOMER}><RewardsPage /></ProtectedRoute>} />
            <Route path="/organizer/account" element={<ProtectedRoute allowedRoles={['ORGANIZER']}><AccountPage /></ProtectedRoute>} />
            <Route path="/organizer/dashboard" element={<ProtectedRoute allowedRoles={['ORGANIZER']}><OrganizerDashboardPage /></ProtectedRoute>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Court owners get their own workspace: only their courts, schedule, prices, counter and revenue. */}
          <Route path="/owner" element={<ProtectedRoute allowedRoles={['OWNER']}><OwnerLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<OwnerOverviewPage />} />
            <Route path="schedule" element={<Navigate to="/owner/bookings" replace />} />
            <Route path="check-in" element={<OwnerCheckInPage />} />
            <Route path="bookings" element={<OwnerBookingsPage />} />
            <Route path="venues" element={<OwnerVenuesPage />} />
            <Route path="venues/:venueId" element={<OwnerVenueDetailPage />} />
            <Route path="revenue" element={<OwnerRevenuePage />} />
            <Route path="products" element={<OwnerProductsPage />} />
            <Route path="orders" element={<OwnerOrdersPage />} />
            <Route path="profile" element={<OwnerProfilePage />} />
            <Route path="rentals" element={<OwnerRentalsPage />} />
            <Route path="feedback" element={<OwnerFeedbackPage />} />
            <Route path="*" element={<Navigate to="/owner/dashboard" replace />} />
          </Route>

          <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><MainLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="role-requests" element={<AdminRoleRequestsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="venues" element={<AdminVenuesPage />} />
            <Route path="owners" element={<AdminOwnersPage />} />
            <Route path="vouchers" element={<AdminVouchersPage />} />
            <Route path="tournaments" element={<AdminTournamentsPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="complaints" element={<AdminComplaintsPage />} />
            <Route path="management" element={<AdminManagementPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
