package sportevent083.DANTsportevent083.match.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record MatchCreateRequest(
        @NotNull(message = "ID đội thứ nhất không được để trống")
        Long team1Id,

        @NotNull(message = "ID đội thứ hai không được để trống")
        Long team2Id,

        @NotNull(message = "Thời gian diễn ra trận đấu không được để trống")
        @Future(message = "Thời gian trận đấu phải ở tương lai")
        LocalDateTime matchTime,

        @Size(max = 255, message = "Địa điểm tối đa 255 ký tự")
        String location
) {
}