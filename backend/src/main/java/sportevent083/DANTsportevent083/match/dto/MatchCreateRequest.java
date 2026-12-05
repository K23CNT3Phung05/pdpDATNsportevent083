package sportevent083.DANTsportevent083.match.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record MatchCreateRequest(
        @NotNull(message = "Giải đấu không được để trống")
        Long tournamentId,

        @Size(max = 100)
        String roundName,

        Long team1Id,

        Long team2Id,

        @Size(max = 150)
        String team1Name,

        @Size(max = 150)
        String team2Name,

        @NotNull(message = "Thời gian diễn ra trận đấu không được để trống")
        LocalDateTime matchTime,

        @Size(max = 255, message = "Địa điểm tối đa 255 ký tự")
        String location
) {
    public MatchCreateRequest(Long team1Id, Long team2Id, LocalDateTime matchTime, String location) {
        this(null, "Vòng bảng", team1Id, team2Id, null, null, matchTime, location);
    }
}
