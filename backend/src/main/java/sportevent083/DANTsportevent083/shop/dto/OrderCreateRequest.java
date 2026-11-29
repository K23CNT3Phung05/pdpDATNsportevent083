package sportevent083.DANTsportevent083.shop.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record OrderCreateRequest(

        @NotNull(message = "ID sản phẩm không được để trống")
        Long productId,

        @NotNull(message = "Số lượng mua không được để trống")
        @Min(value = 1, message = "Số lượng mua tối thiểu là 1")
        Integer quantity,

        @NotBlank(message = "Địa chỉ nhận hàng không được để trống")
        @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
        String shippingAddress,

        @NotBlank(message = "Số điện thoại nhận hàng không được để trống")
        @Size(max = 20, message = "Số điện thoại không hợp lệ")
        String phone
) {
}