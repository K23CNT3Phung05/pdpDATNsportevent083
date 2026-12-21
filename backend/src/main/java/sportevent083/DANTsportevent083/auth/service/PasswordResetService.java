package sportevent083.DANTsportevent083.auth.service;

import jakarta.transaction.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.auth.dto.ForgotPasswordResponse;
import sportevent083.DANTsportevent083.auth.dto.ResetPasswordRequest;
import sportevent083.DANTsportevent083.auth.entity.PasswordResetToken;
import sportevent083.DANTsportevent083.auth.repository.PasswordResetTokenRepository;
import sportevent083.DANTsportevent083.auth.repository.UserTokenRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Forgot-password flow with a 6-digit one-time code.
 * <ul>
 *     <li>The response never reveals whether an email is registered.</li>
 *     <li>Only a BCrypt hash of the code is stored; it expires after 15 minutes and allows 5 attempts.</li>
 *     <li>A new code can be requested at most once per minute.</li>
 *     <li>Resetting the password revokes every active login token of the account.</li>
 * </ul>
 * Without a mail server the code is written to the server log; for the local demo,
 * app.auth.reset.expose-code=true also returns it in the response.
 */
@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);
    private static final int EXPIRES_MINUTES = 15;
    private static final int MAX_ATTEMPTS = 5;
    private static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final String GENERIC_MESSAGE =
            "Nếu email đã đăng ký, mã xác nhận gồm 6 chữ số đã được gửi. Mã có hiệu lực trong 15 phút.";

    private final UserRepository users;
    private final PasswordResetTokenRepository resetTokens;
    private final UserTokenRepository loginTokens;
    private final PasswordEncoder passwordEncoder;
    private final NotificationService notifications;
    private final boolean exposeCode;
    private final SecureRandom random = new SecureRandom();

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.common.service.MailService mailService;

    public PasswordResetService(UserRepository users,
                                PasswordResetTokenRepository resetTokens,
                                UserTokenRepository loginTokens,
                                PasswordEncoder passwordEncoder,
                                NotificationService notifications,
                                @Value("${app.auth.reset.expose-code:false}") boolean exposeCode) {
        this.users = users;
        this.resetTokens = resetTokens;
        this.loginTokens = loginTokens;
        this.passwordEncoder = passwordEncoder;
        this.notifications = notifications;
        this.exposeCode = exposeCode;
    }

    @Transactional
    // CN: Xu ly quen mat khau: tao ma dat lai co han dung
    public ForgotPasswordResponse requestReset(String email) {
        Optional<User> found = users.findByEmailIgnoreCase(email.trim().toLowerCase());
        if (found.isEmpty() || found.get().getStatus() == UserStatus.LOCKED) {
            return new ForgotPasswordResponse(GENERIC_MESSAGE, EXPIRES_MINUTES, null);
        }
        User user = found.get();

        Optional<PasswordResetToken> latest = resetTokens.findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId());
        if (latest.isPresent() && latest.get().getCreatedAt().isAfter(LocalDateTime.now().minus(RESEND_COOLDOWN))) {
            throw new IllegalStateException("Bạn vừa yêu cầu mã. Vui lòng đợi 1 phút rồi thử lại.");
        }

        // Only the newest code stays valid.
        resetTokens.findByUserIdAndUsedFalse(user.getId()).forEach(token -> token.setUsed(true));

        String code = String.format("%06d", random.nextInt(1_000_000));
        PasswordResetToken token = new PasswordResetToken();
        token.setUserId(user.getId());
        token.setCodeHash(passwordEncoder.encode(code));
        token.setExpiresAt(LocalDateTime.now().plusMinutes(EXPIRES_MINUTES));
        resetTokens.save(token);

        // With e-mail configured the code goes only to the inbox; the on-screen demo code is a fallback for local runs.
        boolean mailed = mailService.enabled();
        if (mailed) mailService.passwordResetCode(user.getEmail(), user.getFullName(), code, EXPIRES_MINUTES);
        if (exposeCode && !mailed) {
            log.info("[DEMO] Mã đặt lại mật khẩu cho {}: {}", user.getEmail(), code);
        } else {
            log.info("Đã tạo mã đặt lại mật khẩu cho tài khoản id={}", user.getId());
        }
        return new ForgotPasswordResponse(GENERIC_MESSAGE, EXPIRES_MINUTES, exposeCode && !mailed ? code : null);
    }

    // Failed attempts must be persisted even though the method throws, otherwise the attempt limit never applies.
    @Transactional(dontRollbackOn = IllegalArgumentException.class)
    // CN: Xu ly dat lai mat khau bang ma
    public void resetPassword(ResetPasswordRequest request) {
        String invalid = "Mã xác nhận không đúng hoặc đã hết hạn.";
        User user = users.findByEmailIgnoreCase(request.email().trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException(invalid));
        PasswordResetToken token = resetTokens.findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(user.getId())
                .orElseThrow(() -> new IllegalArgumentException(invalid));

        if (token.getExpiresAt().isBefore(LocalDateTime.now()) || token.getAttempts() >= MAX_ATTEMPTS) {
            token.setUsed(true);
            throw new IllegalArgumentException(invalid);
        }
        if (!passwordEncoder.matches(request.code(), token.getCodeHash())) {
            token.setAttempts(token.getAttempts() + 1);
            int left = MAX_ATTEMPTS - token.getAttempts();
            throw new IllegalArgumentException(left > 0
                    ? "Mã xác nhận không đúng. Bạn còn " + left + " lần thử."
                    : "Mã xác nhận đã bị khóa do nhập sai quá nhiều lần. Vui lòng yêu cầu mã mới.");
        }

        token.setUsed(true);
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        users.save(user);
        loginTokens.findByUserIdAndIsRevokedFalse(user.getId()).forEach(t -> t.setIsRevoked(true));
        notifications.notifyUser(user.getId(), "Mật khẩu đã được đặt lại",
                "Mật khẩu tài khoản của bạn vừa được đặt lại. Nếu không phải bạn, hãy liên hệ quản trị viên ngay.",
                "SECURITY");
    }
}
