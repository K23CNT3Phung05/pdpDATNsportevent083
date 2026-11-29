package sportevent083.DANTsportevent083.payment.dto;

import sportevent083.DANTsportevent083.payment.entity.Payment;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDateTime;

public record PaymentResponse(
        Long id,
        Long userId,
        Long bookingId,
        Double amount,
        PaymentMethod paymentMethod,
        PaymentStatus status,
        String transactionCode,
        LocalDateTime createdAt
) {
    public static PaymentResponse from(Payment payment) {
        return new PaymentResponse(
                payment.getId(),
                payment.getUserId(),
                payment.getBookingId(),
                payment.getAmount(),
                payment.getPaymentMethod(),
                payment.getStatus(),
                payment.getTransactionCode(),
                payment.getCreatedAt()
        );
    }
}