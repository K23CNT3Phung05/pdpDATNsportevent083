package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.service.AdminUserService;

@RestController
@RequestMapping("/api/admin/users")
@CrossOrigin(origins = "http://localhost:8080")
public class AdminUserController {

    private final AdminUserService userService;

    public AdminUserController(AdminUserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<?> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }

    @PutMapping("/{id}/toggle-lock")
    public ResponseEntity<String> toggleUserLock(@PathVariable Long id) {
        userService.toggleUserStatus(id);
        return ResponseEntity.ok("Cập nhật trạng thái tài khoản thành công!");
    }
}