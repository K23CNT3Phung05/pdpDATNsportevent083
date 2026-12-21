package sportevent083.DANTsportevent083.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.auth.dto.AuthResponse;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;

/**
 * Sign in with Google. The page gets an ID token from Google Identity Services; the server checks it with Google
 * (signature, expiry, audience = our client id, verified e-mail) before trusting the e-mail inside.
 * A new e-mail becomes a customer account, like a normal sign-up; an existing one is linked to the Google account.
 */
@Service
public class GoogleAuthService {

    private static final String TOKENINFO = "https://oauth2.googleapis.com/tokeninfo?id_token=";

    private final String clientId;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final LoyaltyService loyaltyService;
    private final AuthService authService;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    public GoogleAuthService(@Value("${app.google.client-id:}") String clientId, UserRepository users,
                             PasswordEncoder passwordEncoder, LoyaltyService loyaltyService, AuthService authService) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.loyaltyService = loyaltyService;
        this.authService = authService;
    }

    public boolean enabled() {
        return !clientId.isEmpty();
    }

    public String clientId() {
        return clientId;
    }

    /** Facts taken from a token Google has vouched for. */
    record GoogleIdentity(String sub, String email, String name) { }

    @Transactional
    // CN: Xu ly dang nhap Google: xac minh ma Google, tao tai khoan neu chua co, cap token
    public AuthResponse signIn(String credential) {
        if (!enabled()) throw new IllegalStateException("Đăng nhập Google chưa được cấu hình trên máy chủ.");
        GoogleIdentity id = verify(credential);

        User user = users.findByGoogleId(id.sub()).orElseGet(() -> users.findByEmailIgnoreCase(id.email()).orElse(null));
        boolean created = false;
        if (user == null) {
            user = new User();
            user.setFullName(id.name() == null || id.name().isBlank() ? id.email().split("@")[0] : id.name().trim());
            user.setEmail(id.email());
            // Nobody knows this password; the account signs in with Google or sets a password via "forgot password".
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID() + "-" + UUID.randomUUID()));
            user.setRole(UserRole.CUSTOMER);
            user.setStatus(UserStatus.ACTIVE);
            created = true;
        }
        if (user.getStatus() == UserStatus.LOCKED) throw new IllegalStateException("Tài khoản của bạn hiện đã bị khóa.");
        if (user.getStatus() == UserStatus.REJECTED) throw new IllegalStateException("Tài khoản của bạn đã bị từ chối kích hoạt.");
        if (user.getGoogleId() == null) user.setGoogleId(id.sub());
        User saved = users.save(user);
        if (created) loyaltyService.grantWelcome(saved.getId());
        return new AuthResponse(saved.getId(), saved.getFullName(), saved.getEmail(), saved.getRole(),
                authService.issueToken(saved.getId()), created ? "Tạo tài khoản bằng Google thành công!" : "Đăng nhập thành công!");
    }

    GoogleIdentity verify(String credential) {
        if (credential == null || credential.isBlank() || credential.length() > 4096) {
            throw new IllegalArgumentException("Thiếu thông tin đăng nhập Google.");
        }
        JsonNode t;
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(TOKENINFO + URLEncoder.encode(credential.trim(), StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(10)).GET().build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) throw new IllegalArgumentException("Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.");
            t = mapper.readTree(res.body());
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Không kết nối được tới Google, vui lòng thử lại.");
        } catch (Exception e) {
            throw new IllegalStateException("Không kết nối được tới Google, vui lòng thử lại.");
        }
        String aud = t.path("aud").asText("");
        String iss = t.path("iss").asText("");
        long exp = t.path("exp").asLong(0);
        boolean verified = "true".equalsIgnoreCase(t.path("email_verified").asText(""));
        if (!clientId.equals(aud) || !(iss.equals("accounts.google.com") || iss.equals("https://accounts.google.com"))
                || exp * 1000 < System.currentTimeMillis() || !verified) {
            throw new IllegalArgumentException("Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.");
        }
        String email = t.path("email").asText("").trim().toLowerCase();
        String sub = t.path("sub").asText("");
        if (email.isEmpty() || sub.isEmpty()) throw new IllegalArgumentException("Tài khoản Google không có email.");
        return new GoogleIdentity(sub, email, t.path("name").asText(null));
    }
}
