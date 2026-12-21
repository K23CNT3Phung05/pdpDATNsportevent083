package sportevent083.DANTsportevent083.venue.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.venue.service.VenueFavoriteService;

import java.util.List;
import java.util.Map;

// CN: API sân yêu thích của khách
@RestController
@RequestMapping("/api/favorites")
public class VenueFavoriteController {
    private final VenueFavoriteService favoriteService;

    public VenueFavoriteController(VenueFavoriteService favoriteService) {
        this.favoriteService = favoriteService;
    }

    // CN: San yeu thich - danh sach
    @GetMapping
    public ResponseEntity<List<Long>> getMyFavorites(Authentication authentication) {
        return ResponseEntity.ok(favoriteService.getMyFavorites(requireUser(authentication)));
    }

    // CN: San yeu thich - them
    @PostMapping("/{venueId}")
    public ResponseEntity<Map<String, String>> addFavorite(Authentication authentication, @PathVariable Long venueId) {
        favoriteService.addFavorite(requireUser(authentication), venueId);
        return ResponseEntity.ok(Map.of("message", "Đã lưu sân yêu thích."));
    }

    // CN: San yeu thich - bo
    @DeleteMapping("/{venueId}")
    public ResponseEntity<Map<String, String>> removeFavorite(Authentication authentication, @PathVariable Long venueId) {
        favoriteService.removeFavorite(requireUser(authentication), venueId);
        return ResponseEntity.ok(Map.of("message", "Đã bỏ sân khỏi mục yêu thích."));
    }

    private String requireUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getName() == null || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để quản lý sân yêu thích.");
        }
        return authentication.getName().trim();
    }
}

