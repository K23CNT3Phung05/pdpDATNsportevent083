package sportevent083.DANTsportevent083.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank(message = "Vui lòng nhập email.")
        @Email(message = "Email không hợp lệ.")
        String email,

        @NotBlank(message = "Vui lòng nhập mã xác nhận.")
        @Pattern(regexp = "\\d{6}", message = "Mã xác nhận gồm 6 chữ số.")
        String code,

        @NotBlank(message = "Vui lòng nhập mật khẩu mới.")
        @Size(min = 6, max = 72, message = "Mật khẩu mới phải từ 6 đến 72 ký tự.")
        String newPassword
) {
}
