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
        PaymentMethod paymentMethod,
        /** Optional: the customer's booking at this venue, so the counter brings the order to that court. */
        Long serveBookingId,
        /** True when the customer collects at the counter: no court is picked automatically. */
        Boolean pickupAtCounter,
        @Size(max = 200, message = "Ghi chú giao hàng tối đa 200 ký tự")
        String deliveryNote,
        /** Home delivery: the customer's pin on the map; shipping is priced on the distance from the shop. */
        Double deliveryLat,
        Double deliveryLng
) {
}
