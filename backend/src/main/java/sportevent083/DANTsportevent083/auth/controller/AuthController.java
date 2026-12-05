package sportevent083.DANTsportevent083.auth.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.auth.dto.AuthResponse;
import sportevent083.DANTsportevent083.auth.dto.LoginRequest;
import sportevent083.DANTsportevent083.auth.dto.LogoutRequest;
import sportevent083.DANTsportevent083.auth.service.AuthService;
import sportevent083.DANTsportevent083.user.dto.UserCreateRequest;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody UserCreateRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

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
