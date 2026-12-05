package sportevent083.DANTsportevent083.booking.dto;

import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

public record BookingStatusUpdateRequest(
        BookingStatus status,
        PaymentStatus paymentStatus
) {
}
