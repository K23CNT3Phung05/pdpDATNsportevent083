package sportevent083.DANTsportevent083.notification.dto;

import sportevent083.DANTsportevent083.notification.entity.UserNotification;
import java.time.LocalDateTime;

public record NotificationResponse(Long id, String title, String message, String type, boolean read, LocalDateTime createdAt) {
    public static NotificationResponse from(UserNotification n) { return new NotificationResponse(n.getId(), n.getTitle(), n.getMessage(), n.getType(), n.isRead(), n.getCreatedAt()); }
}
