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

@RestController
@RequestMapping("/api/reviews")
public class VenueReviewController {
    private final VenueReviewService reviewService;

    public VenueReviewController(VenueReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/venues/{venueId}")
    public ResponseEntity<List<VenueReviewResponse>> getVenueReviews(@PathVariable Long venueId) {
        return ResponseEntity.ok(reviewService.getVenueReviews(venueId));
    }

    @GetMapping("/mine")
    public ResponseEntity<List<VenueReviewResponse>> getMyReviews(Authentication authentication) {
        return ResponseEntity.ok(reviewService.getMyReviews(requireUser(authentication)));
    }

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

