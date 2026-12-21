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

/** Chatbot connected to Google Gemini: open to guests; signed-in users also get answers about their own records. */
@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final GeminiAiService geminiAiService;

    public AiController(GeminiAiService geminiAiService) {
        this.geminiAiService = geminiAiService;
    }

    // CN: Chatbot - kiem tra da bat Gemini chua
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getChatStatus() {
        boolean gemini = geminiAiService.isGeminiConfigured();
        return ResponseEntity.ok(Map.of(
                "available", true,
                "geminiConfigured", gemini,
                "model", gemini ? geminiAiService.model() : "",
                "mode", gemini ? "GEMINI" : "LOCAL"
        ));
    }

    // CN: Chatbot - nhan cau hoi va tra loi (Gemini hoac tra loi du phong)
    @PostMapping("/chat")
    public ResponseEntity<ApiResponse<AiConsultationResponse>> chat(Authentication authentication, @Valid @RequestBody AiConsultationRequest request) {
        AiConsultationResponse response = geminiAiService.consult(request, signedIn(authentication) ? authentication.getName() : null);
        return ResponseEntity.ok(ApiResponse.success(
                "GEMINI".equals(response.provider()) ? "Gemini đã trả lời" : "Trợ lý dự phòng đã trả lời", response));
    }

    // CN: Chatbot - lich su chat cua nguoi dung
    @GetMapping("/history")
    public ResponseEntity<List<AiLog>> getHistory(Authentication authentication) {
        if (!signedIn(authentication)) throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để xem lịch sử chat.");
        return ResponseEntity.ok(geminiAiService.getHistory(authentication.getName()));
    }

    private static boolean signedIn(Authentication a) {
        return a != null && a.isAuthenticated() && !"anonymousUser".equals(a.getName());
    }
}
