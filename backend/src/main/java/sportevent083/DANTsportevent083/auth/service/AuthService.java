package sportevent083.DANTsportevent083.auth.service;
import jakarta.transaction.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.auth.dto.AuthResponse;
import sportevent083.DANTsportevent083.auth.dto.LoginRequest;
import sportevent083.DANTsportevent083.auth.dto.LogoutRequest;
import sportevent083.DANTsportevent083.auth.entity.UserToken;
import sportevent083.DANTsportevent083.auth.repository.UserTokenRepository;
import sportevent083.DANTsportevent083.user.dto.UserCreateRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserTokenRepository userTokenRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(UserRepository userRepository,
                       UserTokenRepository userTokenRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.userTokenRepository = userTokenRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // 1. Đăng ký tài khoản
    @Transactional
    public AuthResponse register(UserCreateRequest request) {
        String cleanEmail = request.email().trim().toLowerCase();

        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email này đã được sử dụng.");
        }

        if (request.phone() != null && !request.phone().isBlank() && userRepository.existsByPhone(request.phone().trim())) {
            throw new IllegalArgumentException("Số điện thoại này đã được sử dụng.");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(cleanEmail);
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(UserRole.CUSTOMER);
        user.setStatus(UserStatus.ACTIVE);

        User savedUser = userRepository.save(user);

        // Sinh token đăng nhập tự động ngay sau khi đăng ký thành công
        String token = createNewToken(savedUser.getId());

        return new AuthResponse(
                savedUser.getId(),
                savedUser.getFullName(),
                savedUser.getEmail(),
                savedUser.getRole(),
                token,
                "Đăng ký tài khoản thành công!"
        );
    }

    // 2. Đăng nhập
    @Transactional
    public AuthResponse login(LoginRequest request) {
        String cleanEmail = request.email().trim().toLowerCase();

        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new IllegalArgumentException("Email hoặc mật khẩu không chính xác."));

        if (user.getStatus() == UserStatus.LOCKED) {
            throw new IllegalStateException("Tài khoản của bạn hiện đã bị khóa.");
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Email hoặc mật khẩu không chính xác.");
        }

        // Sinh session token mới lưu vào DB
        String token = createNewToken(user.getId());

        return new AuthResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                token,
                "Đăng nhập thành công!"
        );
    }

    // 3. Đăng xuất (Thu hồi Token)
    @Transactional
    public void logout(LogoutRequest request) {
        UserToken userToken = userTokenRepository.findByTokenAndIsRevokedFalse(request.token())
                .orElseThrow(() -> new IllegalArgumentException("Token không hợp lệ hoặc đã thu hồi."));

        userToken.setIsRevoked(true);
        userTokenRepository.save(userToken);
    }

    // Hàm tiện ích sinh token
    private String createNewToken(Long userId) {
        String tokenValue = "AUTH-" + UUID.randomUUID().toString();

        UserToken token = new UserToken();
        token.setUserId(userId);
        token.setToken(tokenValue);
        token.setExpiryDate(LocalDateTime.now().plusDays(7)); // Hạn 7 ngày
        token.setIsRevoked(false);

        userTokenRepository.save(token);
        return tokenValue;
    }
}