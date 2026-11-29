package sportevent083.DANTsportevent083.payment.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;

public record PaymentCreateRequest(

        @NotNull(message = "ID lịch đặt sân không được để trống")
        Long bookingId,

        @NotNull(message = "Số tiền thanh toán không được để trống")
        @Min(value = 0, message = "Số tiền thanh toán phải lớn hơn hoặc bằng 0")
        Double amount,

        @NotNull(message = "Phương thức thanh toán không được để trống")
        PaymentMethod paymentMethod
) {
}