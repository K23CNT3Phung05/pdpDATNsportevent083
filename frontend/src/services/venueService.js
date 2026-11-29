import api from './api';

export const venueService = {
  // Lấy danh sách tất cả các sân
  getAllVenues: async (sportType) => {
    try {
      const url = sportType ? `/venues?sport=${sportType}` : '/venues';
      const response = await api.get(url);
      return response.data;
    } catch (error) {
      console.error("Lỗi khi tải danh sách sân:", error);
      throw error;
    }
  },

  // Lấy chi tiết sân theo ID
  getVenueById: async (id) => {
    const response = await api.get(`/venues/${id}`);
    return response.data;
  }
};
