package sportevent083.DANTsportevent083.ai.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.entity.AiLog;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService;
import sportevent083.DANTsportevent083.common.dto.ApiResponse;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final GeminiAiService geminiAiService;

    public AiController(GeminiAiService geminiAiService) {
        this.geminiAiService = geminiAiService;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getChatStatus() {
        return ResponseEntity.ok(Map.of(
                "available", true,
                "geminiConfigured", geminiAiService.isGeminiConfigured(),
                "mode", geminiAiService.isGeminiConfigured() ? "GEMINI_CONFIGURED" : "LOCAL"
        ));
    }

    @PostMapping("/consult")
    public ResponseEntity<ApiResponse<AiConsultationResponse>> consult(
            Authentication authentication,
            @Valid @RequestBody AiConsultationRequest request) {
        String email = (authentication != null && authentication.isAuthenticated() && !"anonymousUser".equals(authentication.getName()))
                ? authentication.getName() : null;
        AiConsultationResponse response = geminiAiService.consult(request, email);
        return ResponseEntity.ok(ApiResponse.success(
                "GEMINI".equals(response.provider()) ? "Gemini đã trả lời" : "Trợ lý dự phòng đã trả lời",
                response));
    }

    @PostMapping("/chat")
    public ResponseEntity<ApiResponse<AiConsultationResponse>> chat(
            Authentication authentication,
            @Valid @RequestBody AiConsultationRequest request) {
        String email = (authentication != null && authentication.isAuthenticated() && !"anonymousUser".equals(authentication.getName()))
                ? authentication.getName() : null;
        AiConsultationResponse response = geminiAiService.consult(request, email);
        return ResponseEntity.ok(ApiResponse.success(
                "GEMINI".equals(response.provider()) ? "Gemini đã trả lời" : "Trợ lý dự phòng đã trả lời",
                response));
    }

    @GetMapping("/history")
    public ResponseEntity<List<AiLog>> getHistory(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để xem lịch sử tư vấn AI.");
        }
        return ResponseEntity.ok(geminiAiService.getHistory(authentication.getName()));
    }
}
