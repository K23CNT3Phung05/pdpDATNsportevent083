package sportevent083.DANTsportevent083.notification.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.notification.entity.UserNotification;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<UserNotification, Long> {
    List<UserNotification> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<UserNotification> findByIdAndUserId(Long id, Long userId);
    List<UserNotification> findByUserIdAndReadFalse(Long userId);
    List<UserNotification> findByUserId(Long userId);
}
