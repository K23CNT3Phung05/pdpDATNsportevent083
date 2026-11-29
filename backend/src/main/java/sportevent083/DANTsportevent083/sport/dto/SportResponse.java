package sportevent083.DANTsportevent083.sport.dto;

public record SportResponse(
        Long id,
        String name,
        String description
) {
    public static SportResponse from(sportevent083.DANTsportevent083.sport.entity.Sport sport) {
        return new SportResponse(sport.getId(), sport.getName(), sport.getDescription());
    }
}