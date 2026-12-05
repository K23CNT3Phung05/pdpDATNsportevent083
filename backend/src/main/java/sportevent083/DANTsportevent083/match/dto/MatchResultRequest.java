package sportevent083.DANTsportevent083.match.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record MatchResultRequest(
        @NotNull(message = "Tỷ số đội 1 không được để trống")
        @Min(value = 0, message = "Tỷ số không được âm")
        Integer team1Score,

        @NotNull(message = "Tỷ số đội 2 không được để trống")
        @Min(value = 0, message = "Tỷ số không được âm")
        Integer team2Score,

        String status
) {
}
