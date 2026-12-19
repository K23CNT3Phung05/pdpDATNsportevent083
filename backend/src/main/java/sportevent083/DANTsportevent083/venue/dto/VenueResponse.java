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
        LocalDateTime updatedAt,
        List<String> amenities,
        String courtType,
        String surface,
        String cancellationPolicy,
        List<String> courts,
        String contactPhone,
        /** Percent of the court price transferred upfront; 0 when the venue takes payment at the counter. */
        int depositPercent,
        /** The owner has a bank account set up, so customers can pay by VietQR transfer. */
        boolean acceptsTransfer,
        /** Customers may use SportEvent vouchers at this venue. */
        boolean acceptsPlatformVouchers
) {
    public static VenueResponse from(Venue venue) {
        return from(venue, (String) null);
    }

    public static VenueResponse from(Venue venue, String ownerName) {
        return from(venue, ownerName, null, false);
    }

    /** With the owner known: the contact phone falls back to the owner's, and transfer depends on the owner's bank account. */
    public static VenueResponse from(Venue venue, sportevent083.DANTsportevent083.user.entity.User owner) {
        return from(venue, owner == null ? null : owner.getFullName(), owner == null ? null : owner.getPhone(),
                sportevent083.DANTsportevent083.payment.service.VietQr.hasBankAccount(owner));
    }

    public static VenueResponse from(Venue venue, String ownerName, String ownerPhone, boolean acceptsTransfer) {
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
                venue.getUpdatedAt(),
                venue.getAmenities() == null ? List.of() : Arrays.stream(venue.getAmenities().split(","))
                        .map(String::trim).filter(s -> !s.isEmpty()).toList(),
                venue.getCourtType(),
                venue.getSurface(),
                venue.getCancellationPolicy(),
                venue.courtList(),
                venue.getContactPhone() != null && !venue.getContactPhone().isBlank() ? venue.getContactPhone() : ownerPhone,
                acceptsTransfer ? venue.depositPercentOrZero() : 0,
                acceptsTransfer,
                venue.takesPlatformVouchers()
        );
    }
}
