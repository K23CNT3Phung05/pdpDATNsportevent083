package sportevent083.DANTsportevent083.venue.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewRequest;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewResponse;
import sportevent083.DANTsportevent083.venue.service.VenueReviewService;

import java.util.List;

// CN: API đánh giá sân: khách viết, chủ sân trả lời, admin ẩn/hiện
@RestController
@RequestMapping("/api/reviews")
public class VenueReviewController {
    private final VenueReviewService reviewService;

    public VenueReviewController(VenueReviewService reviewService) {
        this.reviewService = reviewService;
    }

    // CN: Danh gia - danh gia cua mot san
    @GetMapping("/venues/{venueId}")
    public ResponseEntity<List<VenueReviewResponse>> getVenueReviews(@PathVariable Long venueId) {
        return ResponseEntity.ok(reviewService.getVenueReviews(venueId));
    }

    // CN: Danh gia - danh gia cua toi
    @GetMapping("/mine")
    public ResponseEntity<List<VenueReviewResponse>> getMyReviews(Authentication authentication) {
        return ResponseEntity.ok(reviewService.getMyReviews(requireUser(authentication)));
    }

    // CN: Danh gia - khach viet danh gia sau khi choi
    @PostMapping("/venues/{venueId}")
    public ResponseEntity<VenueReviewResponse> submitReview(Authentication authentication,
            @PathVariable Long venueId, @Valid @RequestBody VenueReviewRequest request) {
        return ResponseEntity.ok(reviewService.submitReview(venueId, requireUser(authentication), request));
    }

    private String requireUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || authentication.getName() == null || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để đánh giá sân.");
        }
        return authentication.getName().trim();
    }
}

