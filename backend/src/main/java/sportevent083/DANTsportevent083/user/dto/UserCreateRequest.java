package sportevent083.DANTsportevent083.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.user.entity.UserRole;

public record UserCreateRequest(

        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        String fullName,

        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 6, max = 72, message = "Mật khẩu phải từ 6 đến 72 ký tự")
        String password,

        @Pattern(
                regexp = "^$|^[0-9+() .-]{8,20}$",
                message = "Số điện thoại không hợp lệ"
        )
        String phone,

        UserRole role
) {
    public UserCreateRequest(String fullName, String email, String password, String phone) {
        this(fullName, email, password, phone, UserRole.CUSTOMER);
    }
}
