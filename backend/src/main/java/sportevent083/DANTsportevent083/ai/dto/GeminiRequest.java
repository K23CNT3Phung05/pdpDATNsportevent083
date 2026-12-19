package sportevent083.DANTsportevent083.ai.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/** Body of Gemini generateContent: the rules (system instruction), the conversation, and output settings. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record GeminiRequest(Content systemInstruction, List<Content> contents, GenerationConfig generationConfig) {

    /** role is "user" or "model" (null for the system instruction). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Content(String role, List<Part> parts) {
        public static Content of(String role, String text) { return new Content(role, List.of(new Part(text))); }
    }

    public record Part(String text) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerationConfig(Integer maxOutputTokens, ThinkingConfig thinkingConfig) {}

    /** Gemini 3 models: "low" keeps chat answers quick. */
    public record ThinkingConfig(String thinkingLevel) {}
}
