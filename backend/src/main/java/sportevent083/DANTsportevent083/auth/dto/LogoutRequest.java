package sportevent083.DANTsportevent083.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record LogoutRequest(
        @NotBlank(message = "Token không được để trống")
        String token
) {
}