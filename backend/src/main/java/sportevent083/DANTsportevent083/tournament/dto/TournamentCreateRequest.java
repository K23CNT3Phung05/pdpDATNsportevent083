package sportevent083.DANTsportevent083.tournament.dto;

import jakarta.validation.constraints.*;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;

import java.time.LocalDate;

public record TournamentCreateRequest(

        @NotBlank(message = "Tên giải đấu không được để trống")
        @Size(max = 150, message = "Tên giải đấu tối đa 150 ký tự")
        String name,

        @Size(max = 2000, message = "Mô tả tối đa 2000 ký tự")
        String description,

        @NotNull(message = "Ngày bắt đầu không được để trống")
        @FutureOrPresent(message = "Ngày bắt đầu phải từ hôm nay trở đi")
        LocalDate startDate,

        @NotNull(message = "Ngày kết thúc không được để trống")
        LocalDate endDate,

        @NotNull(message = "Số lượng đội tối đa không được để trống")
        @Min(value = 2, message = "Giải đấu phải có tối thiểu 2 đội tham gia")
        Integer maxTeams,

        @Size(max = 100)
        String sport,

        @Size(max = 255)
        String location,

        @Min(value = 0, message = "Lệ phí phải lớn hơn hoặc bằng 0")
        Double fee,

        @Size(max = 500)
        String categories,

        @Size(max = 2000)
        String rules,

        @Size(max = 2000)
        String prizes,

        @Size(max = 500)
        String imageUrl,

        TournamentStatus status,

        @DecimalMin(value = "-90", message = "Vĩ độ không hợp lệ") @DecimalMax(value = "90", message = "Vĩ độ không hợp lệ")
        Double latitude,

        @DecimalMin(value = "-180", message = "Kinh độ không hợp lệ") @DecimalMax(value = "180", message = "Kinh độ không hợp lệ")
        Double longitude
) {
    public TournamentCreateRequest(String name, String description, LocalDate startDate, LocalDate endDate, Integer maxTeams) {
        this(name, description, startDate, endDate, maxTeams, null, null, null, null, null, null, null, null, null, null);
    }
}
