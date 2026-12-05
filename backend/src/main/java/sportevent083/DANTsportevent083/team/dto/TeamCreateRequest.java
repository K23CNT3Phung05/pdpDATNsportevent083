package sportevent083.DANTsportevent083.team.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TeamCreateRequest(
        @NotBlank(message = "Tên đội không được để trống")
        @Size(max = 150, message = "Tên đội tối đa 150 ký tự")
        String name,

        @Size(max = 1000, message = "Mô tả tối đa 1000 ký tự")
        String description,

        @Size(max = 100)
        String sport,

        @Size(max = 120)
        String captainName,

        @Size(max = 25)
        String phone,

        @Min(value = 1, message = "Số thành viên tối thiểu là 1")
        Integer memberCount
) {
    public TeamCreateRequest(String name, String description) {
        this(name, description, null, null, null, null);
    }
}
