package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.DashboardStatsDTO;
import sportevent083.DANTsportevent083.admin.service.AdminDashboardService;

@RestController
@RequestMapping("/api/admin/dashboard")
@CrossOrigin(origins = "http://localhost:8080")
public class AdminDashboardController {

    private final AdminDashboardService dashboardService;

    public AdminDashboardController(AdminDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    // Yêu cầu truyền thêm role để phân quyền: Staff gọi sẽ bị chặn, chỉ Admin mới được xem thống kê
    @GetMapping("/stats")
    public ResponseEntity<?> getStats(@RequestParam String role) {
        if (!"ADMIN".equalsIgnoreCase(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Truy cập bị từ chối: Nhân viên (Staff) không được phép xem báo cáo thống kê doanh thu!");
        }
        DashboardStatsDTO stats = dashboardService.getSystemStats();
        return ResponseEntity.ok(stats);
    }
}