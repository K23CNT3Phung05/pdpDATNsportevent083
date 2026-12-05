import { api } from './api';

export const venueService = {
  getAllVenues: async (sportType) => {
    const url = sportType ? `/venues?sport=${encodeURIComponent(sportType)}` : '/venues';
    const response = await api.get(url);
    return response.data;
  },

  getVenueById: async (id) => {
    const response = await api.get(`/venues/${id}`);
    return response.data;
  },
};
