package sportevent083.DANTsportevent083.user.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.user.dto.PasswordChangeRequest;
import sportevent083.DANTsportevent083.user.dto.UserResponse;
import sportevent083.DANTsportevent083.user.dto.UserUpdateRequest;
import sportevent083.DANTsportevent083.user.service.UserService;

import java.util.Map;

// CN: API hồ sơ cá nhân, đổi mật khẩu, tài khoản ngân hàng
@RestController
@RequestMapping("/api/user")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // CN: Ho so - xem thong tin cua toi
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMyProfile(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(userService.getMyProfile(email));
    }

    // CN: Ho so - cap nhat thong tin
    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateMyProfile(
            Authentication authentication,
            @Valid @RequestBody UserUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(userService.updateMyProfile(email, request));
    }

    // CN: Doi mat khau
    @PutMapping("/change-password")
    public ResponseEntity<Map<String, String>> changePassword(
            Authentication authentication,
            @Valid @RequestBody PasswordChangeRequest request) {
        String email = requireAuthenticatedUser(authentication);
        userService.changePassword(email, request);
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công!"));
    }

    /**
     * Bank account deposits are paid into (owners, organizers). Body: {bankBin, accountNo, accountName};
     * all three empty removes the account (venues then stop asking for a deposit).
     */
    // CN: Chu san - cap nhat tai khoan ngan hang nhan coc
    @PutMapping("/bank-account")
    public ResponseEntity<UserResponse> updateBankAccount(Authentication authentication, @RequestBody Map<String, String> body) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(userService.updateBankAccount(email,
                body == null ? null : body.get("bankBin"), body == null ? null : body.get("accountNo"), body == null ? null : body.get("accountName")));
    }

    private String requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        }
        return authentication.getName().trim();
    }
}
