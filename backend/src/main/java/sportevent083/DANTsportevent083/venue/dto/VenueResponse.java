package sportevent083.DANTsportevent083.venue.dto;

import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

public record VenueResponse(
        Long id,
        String name,
        String address,
        String location,
        String provinceName,
        String sportName,
        String sport,
        String sportType,
        String sportKey,
        String description,
        Double pricePerHour,
        Double price,
        Double lat,
        Double lng,
        String imageUrl,
        String image,
        Double rating,
        Integer reviews,
        String badge,
        List<String> slots,
        Long ownerId,
        String ownerName,
        VenueStatus status,
        boolean active,
        String rejectionReason,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static VenueResponse from(Venue venue) {
        return from(venue, null);
    }

    public static VenueResponse from(Venue venue, String ownerName) {
        String rawSlots = venue.getSlots() != null ? venue.getSlots() : "";
        List<String> slotList = Arrays.stream(rawSlots.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();

        return new VenueResponse(
                venue.getId(),
                venue.getName(),
                venue.getAddress(),
                venue.getAddress(),
                venue.getProvinceName(),
                venue.getSportName(),
                venue.getSportName(),
                venue.getSportName(),
                venue.getSportKey(),
                venue.getDescription(),
                venue.getPricePerHour(),
                venue.getPricePerHour(),
                venue.getLatitude(),
                venue.getLongitude(),
                venue.getImageUrl(),
                venue.getImageUrl(),
                venue.getReviewCount() != null && venue.getReviewCount() > 0 && venue.getRating() != null ? venue.getRating() : 0.0,
                venue.getReviewCount() != null ? venue.getReviewCount() : 0,
                venue.getBadge(),
                slotList,
                venue.getOwnerId(),
                ownerName,
                venue.getStatus(),
                venue.isActive(),
                venue.getRejectionReason(),
                venue.getCreatedAt(),
                venue.getUpdatedAt()
        );
    }
}
