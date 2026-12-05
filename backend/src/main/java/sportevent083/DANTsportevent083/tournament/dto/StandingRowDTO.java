package sportevent083.DANTsportevent083.tournament.dto;

public record StandingRowDTO(
        String teamName,
        int played,
        int won,
        int drawn,
        int lost,
        int goalsFor,
        int goalsAgainst,
        int goalDifference,
        int points
) {
}
