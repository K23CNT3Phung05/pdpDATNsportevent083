package sportevent083.DANTsportevent083.user.service;

import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.user.dto.PasswordChangeRequest;
import sportevent083.DANTsportevent083.user.dto.UserResponse;
import sportevent083.DANTsportevent083.user.dto.UserUpdateRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.Objects;

// CN: Nghiệp vụ hồ sơ người dùng và tài khoản ngân hàng
@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public UserResponse getMyProfile(String email) {
        User user = findUserByEmail(email);
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateMyProfile(
            String email,
            @Valid UserUpdateRequest request) {

        User user = findUserByEmail(email);

        String newEmail = request.email().trim().toLowerCase();

        if (!user.getEmail().equalsIgnoreCase(newEmail)
                && userRepository.existsByEmailIgnoreCase(newEmail)) {
            throw new IllegalArgumentException("Email đã được sử dụng bởi tài khoản khác.");
        }

        String phone = request.phone();
        String cleanPhone = sportevent083.DANTsportevent083.common.service.InputRules.phone(phone, "Số điện thoại");
        String cleanName = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.fullName(), "Họ và tên");
        if (cleanName == null) throw new IllegalArgumentException("Vui lòng nhập họ và tên.");
        if (cleanPhone != null && !cleanPhone.equals(user.getPhone())
                && userRepository.existsByPhone(cleanPhone)) {
            throw new IllegalArgumentException("Số điện thoại đã được sử dụng bởi tài khoản khác.");
        }

        user.setFullName(cleanName);
        user.setEmail(newEmail);
        user.setPhone(cleanPhone);

        if (user.getRole() == UserRole.OWNER
                && (request.businessName() != null || request.businessAddress() != null)) {
            String businessName = request.businessName() == null ? user.getBusinessName() : clean(request.businessName());
            String businessAddress = request.businessAddress() == null ? user.getBusinessAddress() : clean(request.businessAddress());
            boolean changed = !Objects.equals(user.getBusinessName(), businessName)
                    || !Objects.equals(user.getBusinessAddress(), businessAddress);
            user.setBusinessName(businessName);
            user.setBusinessAddress(businessAddress);
            if (changed || user.getOwnerVerificationStatus() == OwnerVerificationStatus.REJECTED) {
                boolean complete = businessName != null && businessAddress != null;
                user.setOwnerVerificationStatus(complete ? OwnerVerificationStatus.PENDING : OwnerVerificationStatus.NOT_SUBMITTED);
                user.setOwnerVerificationNote(null);
            }
        }

        User updatedUser = userRepository.save(user);
        return UserResponse.from(updatedUser);
    }

    @Transactional
    public void changePassword(String email, PasswordChangeRequest request) {
        User user = findUserByEmail(email);

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không chính xác.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    /** Owner/organizer bank account for VietQR deposits. Checked and normalised (name in capitals, no accents). */
    @Transactional
    public UserResponse updateBankAccount(String email, String bin, String accountNo, String accountName) {
        User user = findUserByEmail(email);
        if (user.getRole() != UserRole.OWNER && user.getRole() != UserRole.ORGANIZER && user.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Chỉ chủ sân hoặc ban tổ chức mới khai báo tài khoản nhận tiền.");
        }
        boolean clear = (bin == null || bin.isBlank()) && (accountNo == null || accountNo.isBlank()) && (accountName == null || accountName.isBlank());
        if (clear) {
            user.setBankBin(null);
            user.setBankAccountNo(null);
            user.setBankAccountName(null);
        } else {
            String[] acc = sportevent083.DANTsportevent083.payment.service.VietQr.cleanAccount(bin, accountNo, accountName);
            user.setBankBin(acc[0]);
            user.setBankAccountNo(acc[1]);
            user.setBankAccountName(acc[2]);
        }
        return UserResponse.from(userRepository.save(user));
    }

    private User findUserByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản người dùng."));
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
