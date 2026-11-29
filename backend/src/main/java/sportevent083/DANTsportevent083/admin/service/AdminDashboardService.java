package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.dto.DashboardStatsDTO;
import sportevent083.DANTsportevent083.admin.repository.AdminRepository;

@Service
public class AdminDashboardService {

    private final AdminRepository adminRepository;

    public AdminDashboardService(AdminRepository adminRepository) {
        this.adminRepository = adminRepository;
    }

    public DashboardStatsDTO getSystemStats() {
        long totalUsers = adminRepository.count();

        long totalVenues = 15;
        long pendingVenues = 2;
        long totalTournaments = 5;

        return new DashboardStatsDTO(totalUsers, totalVenues, pendingVenues, totalTournaments);
    }
}