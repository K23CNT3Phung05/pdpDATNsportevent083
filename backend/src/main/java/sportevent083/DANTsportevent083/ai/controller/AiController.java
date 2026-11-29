package sportevent083.DANTsportevent083.ai.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.service.GeminiAiService;
import sportevent083.DANTsportevent083.common.dto.ApiResponse;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final GeminiAiService geminiAiService;

    public AiController(GeminiAiService geminiAiService) {
        this.geminiAiService = geminiAiService;
    }

    @PostMapping("/consult")
    public ResponseEntity<ApiResponse<AiConsultationResponse>> consult(
            @Valid @RequestBody AiConsultationRequest request) {
        AiConsultationResponse response = geminiAiService.consult(request);
        return ResponseEntity.ok(ApiResponse.success("Tư vấn từ Gemini AI thành công", response));
    }

    @PostMapping("/chat")
    public ResponseEntity<ApiResponse<AiConsultationResponse>> chat(
            @Valid @RequestBody AiConsultationRequest request) {
        AiConsultationResponse response = geminiAiService.consult(request);
        return ResponseEntity.ok(ApiResponse.success("Chat với Bé 2 thành công", response));
    }
}