package sportevent083.DANTsportevent083.tournament.dto;

import jakarta.validation.constraints.NotNull;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

public record RegistrationPaymentUpdateRequest(
        @NotNull(message = "Trạng thái thanh toán không được để trống")
        PaymentStatus paymentStatus
) {
}
