package sportevent083.DANTsportevent083.user.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.user.dto.RoleRequestDtos;
import sportevent083.DANTsportevent083.user.entity.RoleRequest;
import sportevent083.DANTsportevent083.user.service.RoleRequestService;

import java.util.List;
import java.util.Map;

// CN: API yêu cầu trở thành đối tác (chủ sân, ban tổ chức) và admin duyệt
@RestController
public class RoleRequestController {

    private final RoleRequestService service;

    public RoleRequestController(RoleRequestService service) {
        this.service = service;
    }

    // ----- Signed-in user -----

    // CN: Gui yeu cau lam doi tac (chu san/ban to chuc)
    @PostMapping("/api/user/role-requests")
    public ResponseEntity<RoleRequestDtos.Response> submit(Authentication auth, @Valid @RequestBody RoleRequestDtos.Create body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.submit(auth.getName(), body));
    }

    // CN: Yeu cau doi tac cua toi
    @GetMapping("/api/user/role-requests")
    public List<RoleRequestDtos.Response> mine(Authentication auth) {
        return service.mine(auth.getName());
    }

    // CN: Huy yeu cau doi tac
    @PutMapping("/api/user/role-requests/{id}/cancel")
    public RoleRequestDtos.Response cancel(Authentication auth, @PathVariable Long id) {
        return service.cancel(auth.getName(), id);
    }

    // ----- Admin (secured by /api/admin/** → ROLE_ADMIN) -----

    // CN: Admin - danh sach yeu cau doi tac
    @GetMapping("/api/admin/role-requests")
    public List<RoleRequestDtos.Response> list(@RequestParam(required = false) RoleRequest.Status status) {
        return service.listForAdmin(status);
    }

    // CN: Admin - so yeu cau dang cho
    @GetMapping("/api/admin/role-requests/pending-count")
    public Map<String, Long> pendingCount() {
        return Map.of("count", service.countPending());
    }

    // CN: Admin - duyet/tu choi yeu cau doi tac
    @PutMapping("/api/admin/role-requests/{id}")
    public RoleRequestDtos.Response review(Authentication auth, @PathVariable Long id, @Valid @RequestBody RoleRequestDtos.Review body) {
        return service.review(auth.getName(), id, body);
    }
}
