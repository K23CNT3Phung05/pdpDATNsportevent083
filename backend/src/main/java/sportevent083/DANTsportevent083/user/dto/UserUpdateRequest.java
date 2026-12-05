package sportevent083.DANTsportevent083.user.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserUpdateRequest(

        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        String fullName,

        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @Size(max = 20, message = "Số điện thoại tối đa 20 ký tự")
        String phone,

        @Size(max = 150, message = "Tên cơ sở tối đa 150 ký tự")
        String businessName,

        @Size(max = 255, message = "Địa chỉ kinh doanh tối đa 255 ký tự")
        String businessAddress,

        @Size(max = 30, message = "Mã số thuế tối đa 30 ký tự")
        String taxCode
) {
    public UserUpdateRequest(String fullName, String email, String phone) {
        this(fullName, email, phone, null, null, null);
    }
}
