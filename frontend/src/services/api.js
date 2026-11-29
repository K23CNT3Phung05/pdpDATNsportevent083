import axios from 'axios';

const API_BASE_URL = 'http://localhost:8080/api/admin';

const adminApi = {
  getStats: () => axios.get(`${API_BASE_URL}/dashboard/stats`),
  getAllUsers: () => axios.get(`${API_BASE_URL}/users`),
  toggleUserLock: (userId) => axios.put(`${API_BASE_URL}/users/${userId}/toggle-lock`),
  getPendingVenues: () => axios.get(`${API_BASE_URL}/venues/pending`),
  approveVenue: (venueId, status, reason = '') => 
    axios.put(`${API_BASE_URL}/venues/${venueId}/approval`, { status, reason }),
  getPendingTournaments: () => axios.get(`${API_BASE_URL}/tournaments/pending`),
  approveTournament: (tournamentId, status, reason = '') => 
    axios.put(`${API_BASE_URL}/tournaments/${tournamentId}/status`, { status, reason })
};

export default adminApi;
