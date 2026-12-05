package sportevent083.DANTsportevent083.ai.dto;

public record AiConsultationResponse(
        String answer,
        String provider
) {
    public AiConsultationResponse(String answer) {
        this(answer, "LOCAL");
    }
}
