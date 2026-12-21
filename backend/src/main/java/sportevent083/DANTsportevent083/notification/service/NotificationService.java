package sportevent083.DANTsportevent083.notification.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.notification.dto.NotificationResponse;
import sportevent083.DANTsportevent083.notification.entity.UserNotification;
import sportevent083.DANTsportevent083.notification.repository.NotificationRepository;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import java.util.List;

// CN: Tạo và đọc thông báo cho người dùng
@Service
public class NotificationService {
    private final NotificationRepository repository;
    private final UserRepository users;

    public NotificationService(NotificationRepository repository, UserRepository users) {
        this.repository = repository;
        this.users = users;
    }

    @Transactional
    public void notifyUser(Long userId, String title, String message, String type) {
        if (userId == null || !users.existsById(userId)) return;
        UserNotification n = new UserNotification();
        n.setUserId(userId);
        n.setTitle(title);
        n.setMessage(message);
        n.setType(type);
        repository.save(n);
    }

    public List<NotificationResponse> getMine(String email) {
        return repository.findTop50ByUserIdOrderByCreatedAtDesc(userId(email)).stream().map(NotificationResponse::from).toList();
    }

    @Transactional
    public NotificationResponse markRead(Long id, String email) {
        UserNotification n = owned(id, email);
        n.setRead(true);
        return NotificationResponse.from(repository.save(n));
    }

    @Transactional
    public int markAllRead(String email) {
        List<UserNotification> unread = repository.findByUserIdAndReadFalse(userId(email));
        unread.forEach(n -> n.setRead(true));
        repository.saveAll(unread);
        return unread.size();
    }

    /** Clears the whole list of this user's notifications. */
    @Transactional
    public int deleteAll(String email) {
        List<UserNotification> mine = repository.findByUserId(userId(email));
        repository.deleteAll(mine);
        return mine.size();
    }

    @Transactional
    public void delete(Long id, String email) {
        repository.delete(owned(id, email));
    }

    private UserNotification owned(Long id, String email) {
        return repository.findByIdAndUserId(id, userId(email))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông báo."));
    }

    private Long userId(String email) {
        return users.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."))
                .getId();
    }
}
