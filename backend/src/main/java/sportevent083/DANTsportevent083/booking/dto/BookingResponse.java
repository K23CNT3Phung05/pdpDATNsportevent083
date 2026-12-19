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
        LocalDateTime createdAt,
        Double basePrice,
        Integer priceAdjustPercent,
        String priceRulesNote,
        String voucherCode,
        Double discountAmount,
        Integer pointsEarned,
        String seriesCode,
        String cancelReason,
        LocalDateTime cancellableUntil,
        LocalDateTime checkedInAt,
        Integer courtNo,
        String courtName,
        String venuePhone,
        Double depositAmount,
        Double paidAmount,
        Double remainingAmount,
        LocalDateTime holdUntil,
        LocalDateTime transferClaimedAt,
        LocalDateTime depositConfirmedAt,
        Double refundAmount,
        LocalDateTime refundedAt,
        /** NONE, AWAITING_TRANSFER, TRANSFER_CLAIMED, DEPOSIT_PAID, PAID, REFUND_DUE, REFUNDED. */
        String paymentStage,
        /** Booked by the owner for a customer who phoned or came to the counter. */
        boolean walkIn,
        /** When SportEvent paid the owner back the voucher discount (null = still owed). */
        LocalDateTime voucherSettledAt
) {
    /** Where the money of a booking stands, in one word the pages can switch on. */
    public static String paymentStage(Booking b) {
        double paid = b.paidOrZero();
        if (b.getStatus() == BookingStatus.CANCELLED) {
            if (b.getRefundedAt() != null) return "REFUNDED";
            if (b.getRefundAmount() != null && b.getRefundAmount() > 0) return "REFUND_DUE";
            return "NONE";
        }
        if (b.getPaymentStatus() == PaymentStatus.SUCCESS) return "PAID";
        if (b.depositOrZero() > 0 && paid + 0.5 < b.depositOrZero()) {
            return b.getTransferClaimedAt() != null ? "TRANSFER_CLAIMED" : "AWAITING_TRANSFER";
        }
        if (paid > 0) return "DEPOSIT_PAID";
        return "NONE";
    }

    /** Hours before start a customer can still cancel a confirmed booking (set from configuration). */
    public static volatile int cancelBeforeHours = 3;
    /** Minutes after booking in which the customer may undo a mistaken booking made inside the cancel window. */
    public static final int GRACE_MINUTES = 15;
    /** Even that grace ends this long before the start: the court cannot be resold in the last hour. */
    public static final int MIN_NOTICE_MINUTES = 60;

    /**
     * Last moment the customer can cancel by themselves: until N hours before start. A booking made inside that window
     * can still be undone within {@link #GRACE_MINUTES} of being made, but never later than {@link #MIN_NOTICE_MINUTES}
     * before the start. The same rule holds for a booking still waiting for its deposit. Null when it cannot be cancelled.
     */
    public static LocalDateTime cancellableUntil(Booking b) {
        if (b.getStatus() != BookingStatus.CONFIRMED && b.getStatus() != BookingStatus.PENDING) return null;
        LocalDateTime start = LocalDateTime.of(b.getBookingDate(), b.getStartTime());
        LocalDateTime until = start.minusHours(cancelBeforeHours);
        if (b.getCreatedAt() != null && b.getCreatedAt().plusMinutes(GRACE_MINUTES).isAfter(until)) {
            LocalDateTime grace = b.getCreatedAt().plusMinutes(GRACE_MINUTES);
            LocalDateTime latest = start.minusMinutes(MIN_NOTICE_MINUTES);
            until = grace.isAfter(latest) ? latest : grace;
        }
        return until;
    }

    public static BookingResponse from(Booking booking, String venueName) {
        return from(booking, venueName, null);
    }

    public static BookingResponse from(Booking booking, String venueName, String venueAddress) {
        return from(booking, venueName, venueAddress, booking.getTotalPrice(), List.of());
    }

    public static BookingResponse from(Booking booking, String venueName, String venueAddress, Double courtPrice, List<OrderResponse> shopOrders) {
        return from(booking, venueName, venueAddress, courtPrice, shopOrders, null, null);
    }

    /** Full view with the venue known: court name and the venue's contact phone included. */
    public static BookingResponse from(Booking booking, sportevent083.DANTsportevent083.venue.entity.Venue venue,
                                       String ownerPhone, Double courtPrice, List<OrderResponse> shopOrders) {
        String phone = venue.getContactPhone() != null && !venue.getContactPhone().isBlank() ? venue.getContactPhone() : ownerPhone;
        String court = venue.courtList().size() > 1 || booking.getCourtNo() != null ? venue.courtName(booking.getCourtNo()) : null;
        return from(booking, venue.getName(), venue.getAddress(), courtPrice, shopOrders, court, phone);
    }

    public static BookingResponse from(Booking booking, String venueName, String venueAddress, Double courtPrice,
                                       List<OrderResponse> shopOrders, String courtName, String venuePhone) {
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
                booking.getCreatedAt(),
                booking.getBasePrice(),
                booking.getPriceAdjustPercent(),
                booking.getPriceRulesNote(),
                booking.getVoucherCode(),
                booking.getDiscountAmount() == null ? 0.0 : booking.getDiscountAmount(),
                booking.getPointsEarned() == null ? 0 : booking.getPointsEarned(),
                booking.getSeriesCode(),
                booking.getCancelReason(),
                cancellableUntil(booking),
                booking.getCheckedInAt(),
                booking.getCourtNo(),
                courtName,
                venuePhone,
                booking.depositOrZero(),
                booking.paidOrZero(),
                booking.getPaymentStatus() == PaymentStatus.SUCCESS ? 0.0 : Math.max(0, booking.getTotalPrice() - booking.paidOrZero()),
                booking.getHoldUntil(),
                booking.getTransferClaimedAt(),
                booking.getDepositConfirmedAt(),
                booking.getRefundAmount(),
                booking.getRefundedAt(),
                paymentStage(booking),
                booking.isWalkInBooking(),
                booking.getVoucherSettledAt()
        );
    }
}
