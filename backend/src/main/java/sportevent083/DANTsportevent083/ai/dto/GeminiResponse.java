package sportevent083.DANTsportevent083.ai.dto;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

/** The parts of a Gemini generateContent answer that the assistant reads. */
public record GeminiResponse(List<Candidate> candidates, PromptFeedback promptFeedback) {
    public record Candidate(Content content, String finishReason) {}
    public record Content(List<Part> parts) {}
    public record Part(String text, Boolean thought) {}
    public record PromptFeedback(String blockReason) {}

    /** Text of the first candidate, thought summaries left out; empty when Gemini returned nothing usable. */
    public String text() {
        if (candidates == null || candidates.isEmpty() || candidates.get(0).content() == null || candidates.get(0).content().parts() == null) return "";
        return candidates.get(0).content().parts().stream()
                .filter(p -> !Boolean.TRUE.equals(p.thought()))
                .map(Part::text).filter(Objects::nonNull)
                .collect(Collectors.joining()).trim();
    }
}
