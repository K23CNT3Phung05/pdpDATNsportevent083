package sportevent083.DANTsportevent083.user.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import sportevent083.DANTsportevent083.user.dto.UserResponse;
import sportevent083.DANTsportevent083.user.dto.UserUpdateRequest;
import sportevent083.DANTsportevent083.user.service.UserService;

@RestController
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    /**
     * Lấy thông tin tài khoản đang đăng nhập.
     */
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMyProfile(
            Authentication authentication) {

        String email = requireAuthenticatedUser(authentication);

        return ResponseEntity.ok(
                userService.getMyProfile(email)
        );
    }

    /**
     * Cập nhật thông tin cá nhân.
     */
    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateMyProfile(
            Authentication authentication,
            @Valid @RequestBody UserUpdateRequest request) {

        String email = requireAuthenticatedUser(authentication);

        return ResponseEntity.ok(
                userService.updateMyProfile(email, request)
        );
    }

    /**
     * Kiểm tra người dùng đã đăng nhập.
     */
    private String requireAuthenticatedUser(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {

            throw new AuthenticationCredentialsNotFoundException(
                    "Bạn cần đăng nhập để thực hiện chức năng này."
            );
        }

        return authentication.getName().trim();
    }
}