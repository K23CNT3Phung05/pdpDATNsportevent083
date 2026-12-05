import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const venueSocialApi = {
  getFavorites: () => api.get('/favorites'),
  addFavorite: (venueId) => api.post(`/favorites/${venueId}`),
  removeFavorite: (venueId) => api.delete(`/favorites/${venueId}`),
  getVenueReviews: (venueId) => api.get(`/reviews/venues/${venueId}`),
  getMyReviews: () => api.get('/reviews/mine'),
  submitReview: (venueId, data) => api.post(`/reviews/venues/${venueId}`, data),
};

export async function signOut() {
  const token = localStorage.getItem('token');
  if (token) {
    try { await api.post('/auth/logout', { token }); } catch { /* expire local session even when the server is offline */ }
  }
  ['token', 'role', 'user'].forEach((key) => localStorage.removeItem(key));
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const adminApi = {
  getStats: () => api.get('/admin/dashboard/stats'),
  getAllUsers: () => api.get('/admin/users'),
  toggleUserLock: (userId) => api.put(`/admin/users/${userId}/toggle-lock`),
  updateUserRole: (userId, role) => api.put(`/admin/users/${userId}/role`, { role }),
  updateOwnerVerification: (userId, status, note = '') => api.put(`/admin/users/${userId}/owner-verification`, { status, note }),
  getPendingVenues: () => api.get('/admin/venues/pending'),
  getAllVenues: () => api.get('/admin/venues'),
  approveVenue: (venueId, status, reason = '') =>
    api.put(`/admin/venues/${venueId}/approval`, { status, reason }),
  updateVenue: (venueId, data) => api.put(`/admin/venues/${venueId}`, data),
  deleteVenue: (venueId) => api.delete(`/admin/venues/${venueId}`),
  getPendingTournaments: () => api.get('/admin/tournaments/pending'),
  getAllTournaments: () => api.get('/admin/tournaments'),
  approveTournament: (tournamentId, status, reason = '') =>
    api.put(`/admin/tournaments/${tournamentId}/status`, { status, reason }),
  getAllBookings: () => api.get('/admin/bookings'),
  updateBookingStatus: (bookingId, data) => api.put(`/bookings/${bookingId}/status`, data),
  getLogs: () => api.get('/admin/logs'),
  getSports: () => api.get('/sports'),
  createSport: (data) => api.post('/sports', data),
  updateSport: (id, data) => api.put(`/sports/${id}`, data),
  deleteSport: (id) => api.delete(`/sports/${id}`),
  getProducts: () => api.get('/shop/products'),
  createProduct: (data) => api.post('/shop/products', data),
  updateProduct: (id, data) => api.put(`/shop/products/${id}`, data),
  deleteProduct: (id) => api.delete(`/shop/products/${id}`),
  getAllOrders: () => api.get('/shop/orders'),
  updateOrderStatus: (id, status) => api.put(`/shop/orders/${id}/status`, { status }),
  getNews: () => api.get('/news'),
  createNews: (data) => api.post('/news', data),
  updateNews: (id, data) => api.put(`/news/${id}`, data),
  deleteNews: (id) => api.delete(`/news/${id}`),
};

export default adminApi;
