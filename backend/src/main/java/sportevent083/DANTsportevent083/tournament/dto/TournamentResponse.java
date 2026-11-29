package sportevent083.DANTsportevent083.tournament.dto;

import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record TournamentResponse(
        Long id,
        String name,
        String description,
        Long organizerId,
        LocalDate startDate,
        LocalDate endDate,
        Integer maxTeams,
        TournamentStatus status,
        String rejectionReason,
        LocalDateTime createdAt
) {
    public static TournamentResponse from(Tournament tournament) {
        return new TournamentResponse(
                tournament.getId(),
                tournament.getName(),
                tournament.getDescription(),
                tournament.getOrganizerId(),
                tournament.getStartDate(),
                tournament.getEndDate(),
                tournament.getMaxTeams(),
                tournament.getStatus(),
                tournament.getRejectionReason(),
                tournament.getCreatedAt()
        );
    }
}