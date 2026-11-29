package sportevent083.DANTsportevent083.ai.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;

import java.util.List;

public record AiConsultationRequest(
        @NotBlank(message = "Câu hỏi tư vấn không được để trống")
        @JsonAlias({"message", "question", "text"})
        String prompt,
        List<ChatHistoryItem> history
) {
    public record ChatHistoryItem(
            String role,
            String text
    ) {
    }
}