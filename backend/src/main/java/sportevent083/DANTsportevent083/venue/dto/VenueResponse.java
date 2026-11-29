package sportevent083.DANTsportevent083.venue.dto;

import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;

import java.time.LocalDateTime;

public record VenueResponse(
        Long id,
        String name,
        String address,
        String description,
        Double pricePerHour,
        Long ownerId,
        VenueStatus status,
        String rejectionReason,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static VenueResponse from(Venue venue) {
        return new VenueResponse(
                venue.getId(),
                venue.getName(),
                venue.getAddress(),
                venue.getDescription(),
                venue.getPricePerHour(),
                venue.getOwnerId(),
                venue.getStatus(),
                venue.getRejectionReason(),
                venue.getCreatedAt(),
                venue.getUpdatedAt()
        );
    }
}