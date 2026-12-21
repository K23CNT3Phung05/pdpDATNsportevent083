package sportevent083.DANTsportevent083.auth.service;

import jakarta.transaction.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.auth.dto.AuthResponse;
import sportevent083.DANTsportevent083.auth.dto.LoginRequest;
import sportevent083.DANTsportevent083.auth.dto.LogoutRequest;
import sportevent083.DANTsportevent083.auth.entity.UserToken;
import sportevent083.DANTsportevent083.auth.repository.UserTokenRepository;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.user.dto.UserCreateRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.UUID;

// CN: Nghiệp vụ đăng ký, đăng nhập, cấp và thu hồi token JWT
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserTokenRepository userTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoyaltyService loyaltyService;

    public AuthService(UserRepository userRepository,
                       UserTokenRepository userTokenRepository,
                       PasswordEncoder passwordEncoder,
                       LoyaltyService loyaltyService) {
        this.userRepository = userRepository;
        this.userTokenRepository = userTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.loyaltyService = loyaltyService;
    }

    // 1. Đăng ký tài khoản: luôn là CUSTOMER, kèm voucher chào mừng.
    @Transactional
    // CN: Xu ly dang ky: kiem tra email/SDT trung, ma hoa mat khau BCrypt, tao tai khoan khach hang, tra token
    public AuthResponse register(UserCreateRequest request) {
        String cleanEmail = request.email().trim().toLowerCase();

        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email này đã được sử dụng.");
        }

        String cleanPhone = sportevent083.DANTsportevent083.common.service.InputRules.phone(request.phone(), "Số điện thoại");
        String cleanName = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.fullName(), "Họ và tên");
        if (cleanName == null) throw new IllegalArgumentException("Vui lòng nhập họ và tên.");
        if (cleanPhone != null && userRepository.existsByPhone(cleanPhone)) {
            throw new IllegalArgumentException("Số điện thoại này đã được sử dụng.");
        }

        // Every self-registered account is a customer. OWNER/ORGANIZER are granted only by an admin
        // approving a role request (see RoleRequestService); any role sent by the client is ignored.
        UserRole requestedRole = UserRole.CUSTOMER;

        User user = new User();
        user.setFullName(cleanName);
        user.setEmail(cleanEmail);
        user.setPhone(cleanPhone);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(requestedRole);
        user.setStatus(UserStatus.ACTIVE);

        User savedUser = userRepository.save(user);
        loyaltyService.grantWelcome(savedUser.getId());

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
    // CN: Xu ly dang nhap: tim user theo email, so mat khau BCrypt, chan tai khoan bi khoa, cap token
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

    /** A fresh login token for an account already verified another way (Google sign-in). */
    @Transactional
    public String issueToken(Long userId) {
        return createNewToken(userId);
    }

    // 3. Đăng xuất (Thu hồi Token)
    @Transactional
    // CN: Xu ly dang xuat: thu hoi token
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
        token.setExpiresAt(LocalDateTime.now().plusDays(7));
        token.setIsRevoked(false);

        userTokenRepository.save(token);
        return tokenValue;
    }
}
