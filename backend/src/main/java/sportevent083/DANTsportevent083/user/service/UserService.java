package sportevent083.DANTsportevent083.user.service;

import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import org.springframework.stereotype.Service;

import sportevent083.DANTsportevent083.user.dto.UserResponse;
import sportevent083.DANTsportevent083.user.dto.UserUpdateRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Lấy thông tin tài khoản theo email đang đăng nhập.
     */
    public UserResponse getMyProfile(String email) {
        User user = findUserByEmail(email);
        return UserResponse.from(user);
    }

    /**
     * Cập nhật thông tin cá nhân.
     */
    @Transactional
    public UserResponse updateMyProfile(
            String email,
            @Valid UserUpdateRequest request) {

        User user = findUserByEmail(email);

        String newEmail = request.email().trim().toLowerCase();

        // Kiểm tra email mới có thuộc tài khoản khác không.
        if (!user.getEmail().equalsIgnoreCase(newEmail)
                && userRepository.existsByEmailIgnoreCase(newEmail)) {
            throw new IllegalArgumentException(
                    "Email đã được sử dụng bởi tài khoản khác."
            );
        }

        user.setFullName(request.fullName().trim());
        user.setEmail(newEmail);

        String phone = request.phone();
        user.setPhone(
                phone == null || phone.isBlank()
                        ? null
                        : phone.trim()
        );

        User updatedUser = userRepository.save(user);

        return UserResponse.from(updatedUser);
    }

    /**
     * Tìm tài khoản theo email.
     */
    private User findUserByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Không tìm thấy tài khoản người dùng."
                ));
    }
}