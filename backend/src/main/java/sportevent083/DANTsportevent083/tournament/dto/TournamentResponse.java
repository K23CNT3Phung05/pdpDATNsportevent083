package sportevent083.DANTsportevent083.tournament.dto;

import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentRegistration;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

public record TournamentResponse(
        Long id,
        String name,
        String sport,
        String sportCategory,
        String location,
        Double fee,
        Double entryFee,
        List<String> categories,
        String description,
        String rules,
        String prizes,
        String image,
        String imageUrl,
        Long organizerId,
        String creatorName,
        LocalDate startDate,
        LocalDate endDate,
        Integer maxTeams,
        long currentTeams,
        TournamentStatus status,
        String rejectionReason,
        List<RegisteredTeamSummary> registeredTeamsList,
        LocalDateTime createdAt
) {
    public record RegisteredTeamSummary(
            Long id,
            String regCode,
            String teamName,
            String captain,
            String category,
            String status
    ) {
        public static RegisteredTeamSummary from(TournamentRegistration reg) {
            return new RegisteredTeamSummary(
                    reg.getId(),
                    reg.getRegCode(),
                    reg.getTeamName(),
                    reg.getCaptainName(),
                    reg.getCategory(),
                    reg.getStatus()
            );
        }
    }

    public static TournamentResponse from(Tournament tournament) {
        return from(tournament, null, 0L, List.of());
    }

    public static TournamentResponse from(
            Tournament tournament,
            String creatorName,
            long currentTeams,
            List<RegisteredTeamSummary> teams) {

        String rawCats = (tournament.getCategories() != null && !tournament.getCategories().isBlank())
                ? tournament.getCategories()
                : "Hạng mục chung";
        List<String> catList = Arrays.stream(rawCats.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();

        return new TournamentResponse(
                tournament.getId(),
                tournament.getName(),
                tournament.getSport(),
                tournament.getSport(),
                tournament.getLocation(),
                tournament.getFee(),
                tournament.getFee(),
                catList,
                tournament.getDescription(),
                tournament.getRules(),
                tournament.getPrizes(),
                tournament.getImageUrl(),
                tournament.getImageUrl(),
                tournament.getOrganizerId(),
                creatorName,
                tournament.getStartDate(),
                tournament.getEndDate(),
                tournament.getMaxTeams(),
                currentTeams,
                tournament.getStatus(),
                tournament.getRejectionReason(),
                teams != null ? teams : List.of(),
                tournament.getCreatedAt()
        );
    }
}
