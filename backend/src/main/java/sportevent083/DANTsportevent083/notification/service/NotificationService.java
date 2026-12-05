package sportevent083.DANTsportevent083.notification.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.notification.dto.NotificationResponse;
import sportevent083.DANTsportevent083.notification.entity.UserNotification;
import sportevent083.DANTsportevent083.notification.repository.NotificationRepository;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import java.util.List;

@Service
public class NotificationService {
    private final NotificationRepository repository;
    private final UserRepository users;
    public NotificationService(NotificationRepository repository, UserRepository users) { this.repository = repository; this.users = users; }
    @Transactional public void notifyUser(Long userId, String title, String message, String type) {
        if (userId == null || !users.existsById(userId)) return;
        UserNotification n = new UserNotification(); n.setUserId(userId); n.setTitle(title); n.setMessage(message); n.setType(type); repository.save(n);
    }
    public List<NotificationResponse> getMine(String email) {
        Long id = users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản.")).getId();
        return repository.findTop50ByUserIdOrderByCreatedAtDesc(id).stream().map(NotificationResponse::from).toList();
    }
    @Transactional public NotificationResponse markRead(Long id, String email) {
        Long userId = users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản.")).getId();
        UserNotification n = repository.findByIdAndUserId(id, userId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông báo."));
        n.setRead(true); return NotificationResponse.from(repository.save(n));
    }
}
