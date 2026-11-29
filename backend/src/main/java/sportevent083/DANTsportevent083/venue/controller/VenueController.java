package sportevent083.DANTsportevent083.venue.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.venue.dto.VenueCreateRequest;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.dto.VenueUpdateRequest;
import sportevent083.DANTsportevent083.venue.service.VenueService;

import java.util.List;

@RestController
@RequestMapping("/api/venues")
@CrossOrigin(origins = "http://localhost:5173")
public class VenueController {

    private final VenueService venueService;

    public VenueController(VenueService venueService) {
        this.venueService = venueService;
    }

    // 1. Lấy danh sách sân đã được duyệt (Public cho tất cả mọi người xem)
    @GetMapping
    public ResponseEntity<List<VenueResponse>> getApprovedVenues() {
        return ResponseEntity.ok(venueService.getApprovedVenues());
    }

    // 2. Xem chi tiết 1 sân theo ID
    @GetMapping("/{id}")
    public ResponseEntity<VenueResponse> getVenueById(@PathVariable Long id) {
        return ResponseEntity.ok(venueService.getVenueById(id));
    }

    // 3. Chủ sân tạo sân mới (Yêu cầu đăng nhập)
    @PostMapping
    public ResponseEntity<VenueResponse> createVenue(
            Authentication authentication,
            @Valid @RequestBody VenueCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        VenueResponse response = venueService.createVenue(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 4. Chủ sân cập nhật thông tin sân
    @PutMapping("/{id}")
    public ResponseEntity<VenueResponse> updateVenue(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody VenueUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        VenueResponse response = venueService.updateVenue(id, email, request);
        return ResponseEntity.ok(response);
    }

    // 5. Lấy danh sách sân thuộc sở hữu của chủ sân đang đăng nhập
    @GetMapping("/my-venues")
    public ResponseEntity<List<VenueResponse>> getMyVenues(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<VenueResponse> venues = venueService.getVenuesByOwner(email);
        return ResponseEntity.ok(venues);
    }

    // Hàm tiện ích kiểm tra xác thực người dùng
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