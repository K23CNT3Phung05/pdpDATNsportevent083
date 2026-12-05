package sportevent083.DANTsportevent083.venue.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VenueUpdateRequest(

        @NotBlank(message = "Tên cơ sở sân không được để trống")
        @Size(max = 150, message = "Tên sân tối đa 150 ký tự")
        String name,

        @NotBlank(message = "Địa chỉ sân không được để trống")
        @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
        String address,

        @Size(max = 1000, message = "Mô tả tối đa 1000 ký tự")
        String description,

        @NotNull(message = "Giá thuê sân theo giờ không được để trống")
        @Min(value = 0, message = "Giá thuê sân phải lớn hơn hoặc bằng 0")
        Double pricePerHour,

        @Size(max = 100)
        String sportName,

        @Size(max = 50)
        String sportKey,

        @Size(max = 100)
        String provinceName,

        Double latitude,

        Double longitude,

        @Size(max = 500)
        String imageUrl,

        @Size(max = 500)
        String slots
) {
    public VenueUpdateRequest(String name, String address, String description, Double pricePerHour) {
        this(name, address, description, pricePerHour, null, null, null, null, null, null, null);
    }
}
