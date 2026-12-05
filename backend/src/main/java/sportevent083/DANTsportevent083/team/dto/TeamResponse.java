package sportevent083.DANTsportevent083.team.dto;

import sportevent083.DANTsportevent083.team.entity.Team;
import java.time.LocalDateTime;

public record TeamResponse(
        Long id,
        String name,
        String sport,
        String captainName,
        String phone,
        Integer memberCount,
        String description,
        Long captainId,
        LocalDateTime createdAt
) {
    public static TeamResponse from(Team team) {
        return new TeamResponse(
                team.getId(),
                team.getName(),
                team.getSport(),
                team.getCaptainName(),
                team.getPhone(),
                team.getMemberCount(),
                team.getDescription(),
                team.getCaptainId(),
                team.getCreatedAt()
        );
    }
}
