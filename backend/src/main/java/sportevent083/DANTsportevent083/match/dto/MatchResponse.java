package sportevent083.DANTsportevent083.match.dto;

import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import java.time.LocalDateTime;

public record MatchResponse(
        Long id,
        Long team1Id,
        Long team2Id,
        LocalDateTime matchTime,
        String location,
        String status
) {
    public static MatchResponse from(MatchEntity match) {
        return new MatchResponse(
                match.getId(),
                match.getTeam1Id(),
                match.getTeam2Id(),
                match.getMatchTime(),
                match.getLocation(),
                match.getStatus()
        );
    }
}