package sportevent083.DANTsportevent083.ai.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * A chat question. lat/lng are the customer's position when the browser already shared it,
 * so "sân gần tôi" can be answered with real distances.
 */
public record AiConsultationRequest(
        @NotBlank(message = "Câu hỏi tư vấn không được để trống")
        @Size(max = 1000, message = "Câu hỏi tối đa 1000 ký tự")
        @JsonAlias({"message", "question", "text"})
        String prompt,
        List<ChatHistoryItem> history,
        Double lat,
        Double lng
) {
    public AiConsultationRequest(String prompt, List<ChatHistoryItem> history) {
        this(prompt, history, null, null);
    }

    public record ChatHistoryItem(
            String role,
            String text
    ) {
    }
}
