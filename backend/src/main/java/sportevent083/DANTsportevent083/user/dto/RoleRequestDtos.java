package sportevent083.DANTsportevent083.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.user.entity.RoleRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;

import java.time.LocalDateTime;

public final class RoleRequestDtos {

    private RoleRequestDtos() {
    }

    /** Submitted by a customer who wants to become OWNER or ORGANIZER. */
    public record Create(
            @NotNull(message = "Vui lòng chọn vai trò muốn đăng ký.")
            UserRole requestedRole,

            @NotBlank(message = "Vui lòng nhập tên cơ sở hoặc đơn vị.")
            @Size(max = 150, message = "Tên cơ sở tối đa 150 ký tự.")
            String organizationName,

            @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự.")
            String organizationAddress,

            @Pattern(regexp = "^$|^[0-9+() .-]{8,20}$", message = "Số điện thoại liên hệ không hợp lệ.")
            String contactPhone,

            @NotBlank(message = "Vui lòng mô tả ngắn lý do đăng ký.")
            @Size(max = 1000, message = "Lý do tối đa 1000 ký tự.")
            String reason
    ) {
    }

    /** Admin decision. Status must be APPROVED or REJECTED; a note is required when rejecting. */
    public record Review(
            @NotNull(message = "Vui lòng chọn kết quả xét duyệt.")
            RoleRequest.Status status,

            @Size(max = 500, message = "Ghi chú tối đa 500 ký tự.")
            String note
    ) {
    }

    public record Response(
            Long id,
            Long userId,
            String userName,
            String userEmail,
            String userPhone,
            UserRole currentRole,
            UserRole requestedRole,
            String organizationName,
            String organizationAddress,
            String contactPhone,
            String reason,
            RoleRequest.Status status,
            String adminNote,
            LocalDateTime createdAt,
            LocalDateTime reviewedAt
    ) {
        public static Response from(RoleRequest r, User user) {
            return new Response(r.getId(), r.getUserId(),
                    user != null ? user.getFullName() : null,
                    user != null ? user.getEmail() : null,
                    user != null ? user.getPhone() : null,
                    user != null ? user.getRole() : null,
                    r.getRequestedRole(), r.getOrganizationName(), r.getOrganizationAddress(),
                    r.getContactPhone(), r.getReason(), r.getStatus(), r.getAdminNote(), r.getCreatedAt(), r.getReviewedAt());
        }
    }
}
