package sportevent083.DANTsportevent083.notification.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.notification.dto.NotificationResponse;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import java.util.List;
import java.util.Map;

// CN: API thông báo của tôi: danh sách, đánh dấu đã đọc
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    // CN: Thong bao - danh sach cua toi
    @GetMapping
    public List<NotificationResponse> getMine(Authentication auth) {
        return service.getMine(auth.getName());
    }

    // CN: Thong bao - danh dau da doc
    @PutMapping("/{id}/read")
    public NotificationResponse markRead(Authentication auth, @PathVariable Long id) {
        return service.markRead(id, auth.getName());
    }

    // CN: Thong bao - doc tat ca
    @PutMapping("/read-all")
    public Map<String, Integer> markAllRead(Authentication auth) {
        return Map.of("updated", service.markAllRead(auth.getName()));
    }

    // CN: Thong bao - xoa tat ca thong bao cua toi
    @DeleteMapping
    public Map<String, Integer> deleteAll(Authentication auth) {
        return Map.of("deleted", service.deleteAll(auth.getName()));
    }

    // CN: Thong bao - xoa
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long id) {
        service.delete(id, auth.getName());
        return ResponseEntity.noContent().build();
    }
}
