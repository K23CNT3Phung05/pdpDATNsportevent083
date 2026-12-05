package sportevent083.DANTsportevent083.booking.dto;

import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;

public record BookingResponse(
        Long id,
        String bookingCode,
        Long userId,
        Long venueId,
        String venueName,
        String venueAddress,
        LocalDate bookingDate,
        LocalTime startTime,
        LocalTime endTime,
        String timeSlot,
        String customerName,
        String customerPhone,
        String customerEmail,
        String note,
        Double totalPrice,
        Double totalAmount,
        Double courtPrice,
        Double shopTotal,
        List<OrderResponse> shopOrders,
        Double price,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        BookingStatus status,
        LocalDateTime createdAt
) {
    public static BookingResponse from(Booking booking, String venueName) {
        return from(booking, venueName, null);
    }

    public static BookingResponse from(Booking booking, String venueName, String venueAddress) {
        return from(booking, venueName, venueAddress, booking.getTotalPrice(), List.of());
    }

    public static BookingResponse from(Booking booking, String venueName, String venueAddress, Double courtPrice, List<OrderResponse> shopOrders) {
        String slot = (booking.getTimeSlot() != null && !booking.getTimeSlot().isBlank())
                ? booking.getTimeSlot()
                : String.format("%s - %s", booking.getStartTime(), booking.getEndTime());

        return new BookingResponse(
                booking.getId(),
                booking.getBookingCode(),
                booking.getUserId(),
                booking.getVenueId(),
                venueName,
                venueAddress,
                booking.getBookingDate(),
                booking.getStartTime(),
                booking.getEndTime(),
                slot,
                booking.getCustomerName(),
                booking.getCustomerPhone(),
                booking.getCustomerEmail(),
                booking.getNote(),
                booking.getTotalPrice(),
                booking.getTotalPrice(),
                courtPrice,
                Math.max(0, booking.getTotalPrice() - courtPrice),
                shopOrders,
                booking.getTotalPrice(),
                booking.getPaymentMethod(),
                booking.getPaymentStatus(),
                booking.getStatus(),
                booking.getCreatedAt()
        );
    }
}
