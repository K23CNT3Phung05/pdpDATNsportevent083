package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.AdminUserResponseDTO;
import sportevent083.DANTsportevent083.admin.dto.OwnerVerificationUpdateRequest;
import sportevent083.DANTsportevent083.admin.service.AdminUserService;
import sportevent083.DANTsportevent083.user.entity.UserRole;

import java.util.List;
import java.util.Map;

// CN: API admin quản lý tài khoản: khóa/mở, đổi vai trò
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final AdminUserService userService;

    public AdminUserController(AdminUserService userService) {
        this.userService = userService;
    }

    // CN: Admin - danh sach tai khoan
    @GetMapping
    public ResponseEntity<List<AdminUserResponseDTO>> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }

    // CN: Admin - khoa/mo khoa tai khoan
    @PutMapping("/{id}/toggle-lock")
    public ResponseEntity<AdminUserResponseDTO> toggleUserLock(@PathVariable Long id) {
        return ResponseEntity.ok(userService.toggleUserStatus(id));
    }

    // CN: Admin - doi vai tro tai khoan
    @PutMapping("/{id}/role")
    public ResponseEntity<AdminUserResponseDTO> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload) {
        UserRole role = UserRole.valueOf(payload.getOrDefault("role", "CUSTOMER").trim().toUpperCase());
        return ResponseEntity.ok(userService.updateUserRole(id, role));
    }

    // CN: Admin - xac minh ho so chu san
    @PutMapping("/{id}/owner-verification")
    public ResponseEntity<AdminUserResponseDTO> updateOwnerVerification(
            @PathVariable Long id,
            @RequestBody OwnerVerificationUpdateRequest request) {
        return ResponseEntity.ok(userService.updateOwnerVerification(id, request.status(), request.note()));
    }
}
