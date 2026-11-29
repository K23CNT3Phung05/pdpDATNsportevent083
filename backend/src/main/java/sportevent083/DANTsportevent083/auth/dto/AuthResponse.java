package sportevent083.DANTsportevent083.auth.dto;

import sportevent083.DANTsportevent083.user.entity.UserRole;

public record AuthResponse(
        Long userId,
        String fullName,
        String email,
        UserRole role,
        String token,
        String message
) {
}