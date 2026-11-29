package sportevent083.DANTsportevent083.team.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TeamCreateRequest(
        @NotBlank(message = "Tên đội không được để trống")
        @Size(max = 150, message = "Tên đội tối đa 150 ký tự")
        String name,

        @Size(max = 1000, message = "Mô tả tối đa 1000 ký tự")
        String description
) {
}