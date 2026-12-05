package sportevent083.DANTsportevent083.shop.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;

public record OrderCreateRequest(

        @NotNull(message = "ID sản phẩm không được để trống")
        Long productId,

        @NotNull(message = "Số lượng mua không được để trống")
        @Min(value = 1, message = "Số lượng mua tối thiểu là 1")
        Integer quantity,

        @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
        String shippingAddress,

        @Size(max = 20, message = "Số điện thoại không hợp lệ")
        String phone,
        PaymentMethod paymentMethod
) {
}
