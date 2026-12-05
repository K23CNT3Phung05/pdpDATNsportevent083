package sportevent083.DANTsportevent083.shop.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;

public record ProductCreateRequest(

        @NotBlank(message = "Tên sản phẩm không được để trống")
        @Size(max = 150, message = "Tên sản phẩm tối đa 150 ký tự")
        String name,

        @Size(max = 1000, message = "Mô tả tối đa 1000 ký tự")
        String description,

        @NotNull(message = "Giá sản phẩm không được để trống")
        @Min(value = 0, message = "Giá sản phẩm phải lớn hơn hoặc bằng 0")
        Double price,

        @NotNull(message = "Số lượng tồn kho không được để trống")
        @Min(value = 0, message = "Số lượng tồn kho không được âm")
        Integer stockQuantity,

        String imageUrl,

        @Size(max = 80)
        String category,

        @Size(max = 80)
        String brand,

        Long venueId,
        FulfillmentType fulfillmentType
) {
    public ProductCreateRequest(String name, String description, Double price, Integer stockQuantity, String imageUrl) {
        this(name, description, price, stockQuantity, imageUrl, null, null, null, null);
    }
}
