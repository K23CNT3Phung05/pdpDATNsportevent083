package sportevent083.DANTsportevent083.venue.dto;

import sportevent083.DANTsportevent083.venue.entity.VenueReview;

import java.time.LocalDateTime;

public record VenueReviewResponse(
        Long id,
        Long venueId,
        Long bookingId,
        String venueName,
        String reviewerName,
        Integer rating,
        String comment,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        boolean hidden,
        String hiddenReason,
        String ownerReply,
        LocalDateTime ownerRepliedAt
) {
    public static VenueReviewResponse from(VenueReview review, String venueName, String reviewerName) {
        return new VenueReviewResponse(review.getId(), review.getVenueId(), review.getBookingId(), venueName,
                reviewerName, review.getRating(), review.getComment(), review.getCreatedAt(), review.getUpdatedAt(),
                Boolean.TRUE.equals(review.getHidden()), review.getHiddenReason(),
                review.getOwnerReply(), review.getOwnerRepliedAt());
    }
}
