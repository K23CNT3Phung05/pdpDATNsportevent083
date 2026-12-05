package sportevent083.DANTsportevent083.match.dto;

import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import java.time.LocalDateTime;

public record MatchResponse(
        Long id,
        Long tournamentId,
        String roundName,
        Long team1Id,
        Long team2Id,
        String team1Name,
        String team2Name,
        Integer team1Score,
        Integer team2Score,
        LocalDateTime matchTime,
        String location,
        String status
) {
    public static MatchResponse from(MatchEntity match) {
        return new MatchResponse(
                match.getId(),
                match.getTournamentId(),
                match.getRoundName(),
                match.getTeam1Id(),
                match.getTeam2Id(),
                match.getTeam1Name(),
                match.getTeam2Name(),
                match.getTeam1Score(),
                match.getTeam2Score(),
                match.getMatchTime(),
                match.getLocation(),
                match.getStatus()
        );
    }
}
