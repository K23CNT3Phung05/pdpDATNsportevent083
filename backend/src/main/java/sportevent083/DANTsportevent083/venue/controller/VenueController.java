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
import java.util.Map;

// CN: API sân: tìm kiếm, chi tiết, chủ sân thêm/sửa/ngừng kinh doanh
@RestController
@RequestMapping("/api/venues")
public class VenueController {

    private final VenueService venueService;

    public VenueController(VenueService venueService) {
        this.venueService = venueService;
    }

    // CN: Tim san - danh sach san (loc mon, tinh, gia)
    @GetMapping
    public ResponseEntity<List<VenueResponse>> getApprovedVenues(
            @RequestParam(required = false) String sport,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String province,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        List<VenueResponse> all = venueService.getApprovedVenues(sport, keyword, province);
        if (page == null && size == null) return ResponseEntity.ok(all);
        // Paged: same array body, one page of it; the full count travels in X-Total-Count.
        int s = size == null ? 24 : Math.max(1, Math.min(size, 100));
        int p = page == null ? 0 : Math.max(0, page);
        int from = (int) Math.min((long) p * s, all.size());
        int to = Math.min(from + s, all.size());
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(all.size()))
                .header("Access-Control-Expose-Headers", "X-Total-Count")
                .body(all.subList(from, to));
    }

    // CN: Chi tiet san
    @GetMapping("/{id}")
    public ResponseEntity<VenueResponse> getVenueById(@PathVariable Long id) {
        return ResponseEntity.ok(venueService.getVenueById(id));
    }

    // CN: Chu san - them san moi
    @PostMapping
    public ResponseEntity<VenueResponse> createVenue(
            Authentication authentication,
            @Valid @RequestBody VenueCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        VenueResponse response = venueService.createVenue(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Chu san - sua san
    @PutMapping("/{id}")
    public ResponseEntity<VenueResponse> updateVenue(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody VenueUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        VenueResponse response = venueService.updateVenue(id, email, request);
        return ResponseEntity.ok(response);
    }

    // CN: Chu san - xoa/ngung kinh doanh san
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteVenue(
            Authentication authentication,
            @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        venueService.deleteVenue(id, email);
        return ResponseEntity.ok(Map.of("message", "Đã lưu trữ sân. Lịch sử đặt sân được giữ nguyên."));
    }

    // CN: Chu san - san cua toi
    @GetMapping("/my-venues")
    public ResponseEntity<List<VenueResponse>> getMyVenues(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<VenueResponse> venues = venueService.getVenuesByOwner(email);
        return ResponseEntity.ok(venues);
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
