package sportevent083.DANTsportevent083.user.dto;

import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String fullName,
        String email,
        String phone,
        UserRole role,
        UserStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.getStatus(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}