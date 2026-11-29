package sportevent083.DANTsportevent083.booking.dto;

import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record BookingResponse(
        Long id,
        Long userId,
        Long venueId,
        String venueName,
        LocalDate bookingDate,
        LocalTime startTime,
        LocalTime endTime,
        Double totalPrice,
        BookingStatus status,
        LocalDateTime createdAt
) {
    public static BookingResponse from(Booking booking, String venueName) {
        return new BookingResponse(
                booking.getId(),
                booking.getUserId(),
                booking.getVenueId(),
                venueName,
                booking.getBookingDate(),
                booking.getStartTime(),
                booking.getEndTime(),
                booking.getTotalPrice(),
                booking.getStatus(),
                booking.getCreatedAt()
        );
    }
}