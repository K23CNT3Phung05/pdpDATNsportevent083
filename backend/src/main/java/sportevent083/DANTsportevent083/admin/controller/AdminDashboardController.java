package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.DashboardStatsDTO;
import sportevent083.DANTsportevent083.admin.service.AdminDashboardService;

// CN: API trang Tổng quan của admin: số liệu toàn hệ thống
@RestController
@RequestMapping("/api/admin/dashboard")
public class AdminDashboardController {

    private final AdminDashboardService dashboardService;

    public AdminDashboardController(AdminDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    // CN: Admin - thong ke tong quan toan he thong (trang Tong quan)
    @GetMapping("/stats")
    public ResponseEntity<?> getStats(@RequestParam(required = false) String role) {
        if (role != null && !role.isBlank() && !"ADMIN".equalsIgnoreCase(role.trim())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Truy cập bị từ chối: Nhân viên (Staff) không được phép xem báo cáo thống kê doanh thu!");
        }
        DashboardStatsDTO stats = dashboardService.getSystemStats();
        return ResponseEntity.ok(stats);
    }
}
