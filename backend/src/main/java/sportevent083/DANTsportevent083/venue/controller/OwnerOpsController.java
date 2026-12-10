package sportevent083.DANTsportevent083.venue.controller;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewResponse;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.BlockRequest;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.BlockView;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.RentalDecision;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.RentalView;
import sportevent083.DANTsportevent083.venue.service.VenueReviewService;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Court owner operations on their own courts: slot blocks, review replies, organizers' rental requests. */
@RestController
@RequestMapping("/api/owner")
public class OwnerOpsController {
    private final VenueOpsService ops;
    private final VenueReviewService reviews;

    public OwnerOpsController(VenueOpsService ops, VenueReviewService reviews) {
        this.ops = ops;
        this.reviews = reviews;
    }

    @GetMapping("/blocks")
    public List<BlockView> blocks(Authentication auth,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                  @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ops.listBlocks(auth.getName(), from, to);
    }

    @PostMapping("/blocks")
    public BlockView addBlock(Authentication auth, @RequestBody BlockRequest request) {
        return ops.addBlock(auth.getName(), request);
    }

    @DeleteMapping("/blocks/{id}")
    public ResponseEntity<Map<String, String>> removeBlock(Authentication auth, @PathVariable Long id) {
        ops.removeBlock(auth.getName(), id);
        return ResponseEntity.ok(Map.of("message", "Đã mở lại khung giờ."));
    }

    @GetMapping("/reviews")
    public List<VenueReviewResponse> reviews(Authentication auth) {
        return reviews.getOwnerReviews(auth.getName());
    }

    @PutMapping("/reviews/{id}/reply")
    public VenueReviewResponse reply(Authentication auth, @PathVariable Long id, @RequestBody Map<String, String> body) {
        return reviews.reply(id, auth.getName(), body == null ? null : body.get("reply"));
    }

    @GetMapping("/rental-requests")
    public List<RentalView> rentals(Authentication auth) {
        return ops.ownerRentals(auth.getName());
    }

    @PutMapping("/rental-requests/{id}/approve")
    public RentalView approve(Authentication auth, @PathVariable Long id, @RequestBody(required = false) RentalDecision decision) {
        return ops.approveRental(auth.getName(), id, decision);
    }

    @PutMapping("/rental-requests/{id}/reject")
    public RentalView reject(Authentication auth, @PathVariable Long id, @RequestBody(required = false) RentalDecision decision) {
        return ops.rejectRental(auth.getName(), id, decision);
    }
}
