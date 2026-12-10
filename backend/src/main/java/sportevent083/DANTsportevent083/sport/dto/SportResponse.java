package sportevent083.DANTsportevent083.sport.dto;

import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.sport.entity.Sport;

public record SportResponse(
        Long id,
        String name,
        String description,
        String slug,
        Integer sortOrder
) {
    public static SportResponse from(Sport sport) {
        String slug = sport.getSlug() != null && !sport.getSlug().isBlank() ? sport.getSlug() : SportKeys.of(sport.getName());
        return new SportResponse(sport.getId(), sport.getName(), sport.getDescription(), slug, sport.getSortOrder());
    }
}
