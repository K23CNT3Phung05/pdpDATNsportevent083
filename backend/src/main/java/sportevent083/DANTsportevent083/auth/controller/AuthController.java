package sportevent083.DANTsportevent083.auth.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.auth.dto.AuthResponse;
import sportevent083.DANTsportevent083.auth.dto.ForgotPasswordRequest;
import sportevent083.DANTsportevent083.auth.dto.ForgotPasswordResponse;
import sportevent083.DANTsportevent083.auth.dto.LoginRequest;
import sportevent083.DANTsportevent083.auth.dto.LogoutRequest;
import sportevent083.DANTsportevent083.auth.dto.ResetPasswordRequest;
import sportevent083.DANTsportevent083.auth.service.AuthService;
import sportevent083.DANTsportevent083.auth.service.PasswordResetService;
import sportevent083.DANTsportevent083.user.dto.UserCreateRequest;

import java.util.Map;

// CN: API đăng ký, đăng nhập (kể cả Google), quên/đặt lại mật khẩu, đăng xuất
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;

    public AuthController(AuthService authService, PasswordResetService passwordResetService) {
        this.authService = authService;
        this.passwordResetService = passwordResetService;
    }

    // CN: Dang ky tai khoan khach hang
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody UserCreateRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Dang nhap bang email + mat khau, tra token
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    /** Body: {"credential": "<Google ID token>"} from Google Identity Services. */
    // CN: Dang nhap bang Google
    @PostMapping("/google")
    public ResponseEntity<AuthResponse> google(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(googleAuthService.signIn(body == null ? null : body.get("credential")));
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.auth.service.GoogleAuthService googleAuthService;

    // CN: Quen mat khau - gui ma dat lai qua email
    @PostMapping("/forgot-password")
    public ResponseEntity<ForgotPasswordResponse> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        return ResponseEntity.ok(passwordResetService.requestReset(request.email()));
    }

    // CN: Dat lai mat khau bang ma da gui
    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request);
        return ResponseEntity.ok(Map.of("message", "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới."));
    }

    // CN: Dang xuat - huy token
    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody(required = false) LogoutRequest request) {
        if (request != null && request.token() != null && !request.token().isBlank()) {
            authService.logout(request);
        } else if (authHeader != null && !authHeader.isBlank()) {
            authService.revokeToken(authHeader);
        } else {
            throw new IllegalArgumentException("Thiếu token đăng xuất.");
        }
        return ResponseEntity.ok(Map.of("message", "Đăng xuất thành công!"));
    }
}
