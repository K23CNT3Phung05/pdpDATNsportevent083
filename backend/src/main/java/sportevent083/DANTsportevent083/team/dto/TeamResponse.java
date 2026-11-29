package sportevent083.DANTsportevent083.team.dto;

import sportevent083.DANTsportevent083.team.entity.Team;
import java.time.LocalDateTime;

public record TeamResponse(
        Long id,
        String name,
        String description,
        Long captainId,
        LocalDateTime createdAt
) {
    public static TeamResponse from(Team team) {
        return new TeamResponse(
                team.getId(),
                team.getName(),
                team.getDescription(),
                team.getCaptainId(),
                team.getCreatedAt()
        );
    }
}