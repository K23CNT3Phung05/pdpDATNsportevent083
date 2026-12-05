package sportevent083.DANTsportevent083.admin.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.dto.AdminUserResponseDTO;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.admin.repository.AdminRepository;
import sportevent083.DANTsportevent083.auth.entity.UserToken;
import sportevent083.DANTsportevent083.auth.repository.UserTokenRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;

import java.util.List;

@Service
public class AdminUserService {

    private final AdminRepository adminRepository;
    private final UserTokenRepository userTokenRepository;
    private final AdminLogRepository adminLogRepository;

    public AdminUserService(
            AdminRepository adminRepository,
            UserTokenRepository userTokenRepository,
            AdminLogRepository adminLogRepository) {
        this.adminRepository = adminRepository;
        this.userTokenRepository = userTokenRepository;
        this.adminLogRepository = adminLogRepository;
    }

    public List<AdminUserResponseDTO> getAllUsers() {
        return adminRepository.findAll().stream().map(this::toResponse).toList();
    }

    @Transactional
    public AdminUserResponseDTO toggleUserStatus(Long userId) {
        User user = adminRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng với ID: " + userId));
        if (user.getRole() == UserRole.ADMIN) {
            throw new IllegalStateException("Không thể khóa tài khoản Quản trị viên.");
        }

        UserStatus nextStatus = (user.getStatus() == UserStatus.LOCKED)
                ? UserStatus.ACTIVE
                : UserStatus.LOCKED;
        user.setStatus(nextStatus);
        User saved = adminRepository.save(user);

        if (nextStatus == UserStatus.LOCKED) {
            List<UserToken> tokens = userTokenRepository.findByUserIdAndIsRevokedFalse(user.getId());
            tokens.forEach(t -> t.setIsRevoked(true));
            userTokenRepository.saveAll(tokens);
        }

        adminLogRepository.save(new AdminLog(
                0L,
                "TOGGLE_USER_STATUS",
                "Cập nhật trạng thái tài khoản " + user.getEmail() + " -> " + nextStatus
        ));

        return toResponse(saved);
    }

    @Transactional
    public AdminUserResponseDTO updateUserRole(Long userId, UserRole role) {
        User user = adminRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng với ID: " + userId));
        if (role == null) throw new IllegalArgumentException("Vai trò không hợp lệ.");
        if (user.getRole() == UserRole.ADMIN && role != UserRole.ADMIN
                && adminRepository.findAll().stream().filter(existing -> existing.getRole() == UserRole.ADMIN).count() <= 1) {
            throw new IllegalStateException("Không thể hạ quyền quản trị viên cuối cùng của hệ thống.");
        }
        user.setRole(role);
        User saved = adminRepository.save(user);

        adminLogRepository.save(new AdminLog(
                0L,
                "UPDATE_USER_ROLE",
                "Đổi vai trò tài khoản " + user.getEmail() + " -> " + role
        ));

        return toResponse(saved);
    }

    @Transactional
    public AdminUserResponseDTO updateOwnerVerification(Long userId, OwnerVerificationStatus status, String note) {
        User user = adminRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng với ID: " + userId));
        if (user.getRole() != UserRole.OWNER) {
            throw new IllegalStateException("Chỉ có thể xác minh tài khoản chủ sân.");
        }
        if (status == null || status == OwnerVerificationStatus.NOT_SUBMITTED) {
            throw new IllegalArgumentException("Trạng thái xác minh không hợp lệ.");
        }
        if (status == OwnerVerificationStatus.VERIFIED
                && (blank(user.getBusinessName()) || blank(user.getBusinessAddress()) || blank(user.getTaxCode()))) {
            throw new IllegalStateException("Chủ sân cần điền tên cơ sở, địa chỉ và mã số thuế trước khi xác minh.");
        }
        if (status == OwnerVerificationStatus.REJECTED && blank(note)) {
            throw new IllegalArgumentException("Vui lòng ghi lý do để chủ sân biết cách bổ sung hồ sơ.");
        }

        user.setOwnerVerificationStatus(status);
        user.setOwnerVerificationNote(status == OwnerVerificationStatus.REJECTED ? note.trim() : null);
        User saved = adminRepository.save(user);
        adminLogRepository.save(new AdminLog(0L, "OWNER_VERIFICATION_" + status.name(),
                "Cập nhật xác minh chủ sân " + user.getEmail() + " -> " + status));
        return toResponse(saved);
    }

    private AdminUserResponseDTO toResponse(User user) {
        return new AdminUserResponseDTO(
                user.getId(), user.getEmail(), user.getFullName(), user.getPhone(),
                user.getRole(), user.getStatus(), user.getBusinessName(), user.getBusinessAddress(),
                user.getTaxCode(), user.getOwnerVerificationStatus() != null ? user.getOwnerVerificationStatus() : OwnerVerificationStatus.NOT_SUBMITTED,
                user.getOwnerVerificationNote());
    }

    private boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
