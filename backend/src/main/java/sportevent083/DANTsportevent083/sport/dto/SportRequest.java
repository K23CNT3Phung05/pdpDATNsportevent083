package sportevent083.DANTsportevent083.sport.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import sportevent083.DANTsportevent083.sport.entity.Sport;

public record SportRequest(
        @NotBlank(message = "Tên môn thể thao không được để trống")
        @Size(max = 100, message = "Tên tối đa 100 ký tự")
        String name,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description
) {
    public static SportResponse from(Sport sport) {
        return new SportResponse(sport.getId(), sport.getName(), sport.getDescription());
    }
}