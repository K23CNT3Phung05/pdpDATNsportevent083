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

    // 1. Đăng ký tài khoản (hỗ trợ CUSTOMER, OWNER, ORGANIZER; không cho phép tự đăng ký ADMIN)
    @Transactional
    public AuthResponse register(UserCreateRequest request) {
        String cleanEmail = request.email().trim().toLowerCase();

        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email này đã được sử dụng.");
        }

        if (request.phone() != null && !request.phone().isBlank() && userRepository.existsByPhone(request.phone().trim())) {
            throw new IllegalArgumentException("Số điện thoại này đã được sử dụng.");
        }

        UserRole requestedRole = request.role() == null ? UserRole.CUSTOMER : request.role();
        if (requestedRole == UserRole.ADMIN) {
            throw new IllegalArgumentException("Không thể tự đăng ký tài khoản Quản trị viên (ADMIN).");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(cleanEmail);
        user.setPhone(request.phone() != null && !request.phone().isBlank() ? request.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(requestedRole);
        user.setStatus(UserStatus.ACTIVE);

        User savedUser = userRepository.save(user);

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
        if (user.getStatus() == UserStatus.REJECTED) {
            throw new IllegalStateException("Tài khoản của bạn đã bị từ chối kích hoạt.");
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Email hoặc mật khẩu không chính xác.");
        }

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
        if (request == null || request.token() == null || request.token().isBlank()) {
            throw new IllegalArgumentException("Token không được để trống.");
        }
        revokeToken(request.token());
    }

    @Transactional
    public void revokeToken(String rawToken) {
        String cleanToken = rawToken.startsWith("Bearer ") ? rawToken.substring(7).trim() : rawToken.trim();
        UserToken userToken = userTokenRepository.findByTokenAndIsRevokedFalse(cleanToken)
                .orElseThrow(() -> new IllegalArgumentException("Token không hợp lệ hoặc đã thu hồi."));

        userToken.setIsRevoked(true);
        userTokenRepository.save(userToken);
    }

    private String createNewToken(Long userId) {
        String tokenValue = "AUTH-" + UUID.randomUUID();

        UserToken token = new UserToken();
        token.setUserId(userId);
        token.setToken(tokenValue);
        token.setExpiryDate(LocalDateTime.now().plusDays(7));
        token.setIsRevoked(false);

        userTokenRepository.save(token);
        return tokenValue;
    }
}
