package sportevent083.DANTsportevent083.notification.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.notification.dto.NotificationResponse;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import java.util.List;

@RestController @RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService service;
    public NotificationController(NotificationService service) { this.service = service; }
    @GetMapping public List<NotificationResponse> getMine(Authentication auth) { return service.getMine(auth.getName()); }
    @PutMapping("/{id}/read") public NotificationResponse markRead(Authentication auth, @PathVariable Long id) { return service.markRead(id, auth.getName()); }
}
