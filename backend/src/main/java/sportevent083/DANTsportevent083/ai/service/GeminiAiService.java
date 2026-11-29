package sportevent083.DANTsportevent083.ai.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.dto.GeminiRequest;
import sportevent083.DANTsportevent083.ai.dto.GeminiResponse;

import java.util.List;

@Service
public class GeminiAiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiAiService.class);

    private static final String SYSTEM_INSTRUCTION = """
            Bạn là trợ lý AI của nền tảng thể thao SportEvent tại Việt Nam.
            Hãy trả lời ngắn gọn, rõ ràng, đúng trọng tâm bằng tiếng Việt về:
            - Cách tìm sân theo môn thể thao, tỉnh/thành (34 tỉnh/thành), định vị GPS và Google Maps.
            - Cách đặt sân và lưu ý khi đăng nhập tài khoản.
            - Cách xem và đăng ký tham gia các giải đấu thể thao.
            """;

    private final RestTemplate restTemplate;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent}")
    private String geminiApiUrl;

    public GeminiAiService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public AiConsultationResponse consult(AiConsultationRequest request) {
        if (request == null || request.prompt() == null || request.prompt().isBlank()) {
            return new AiConsultationResponse("Bạn vui lòng nhập câu hỏi để trợ lý AI hỗ trợ nhé.");
        }

        String apiKey = geminiApiKey == null ? "" : geminiApiKey.trim();
        if (apiKey.isBlank() || "YOUR_GEMINI_API_KEY".equalsIgnoreCase(apiKey)) {
            return new AiConsultationResponse("Khóa Gemini API chưa được cấu hình trên máy chủ.");
        }

        String endpoint = geminiApiUrl == null || geminiApiUrl.isBlank()
                ? "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
                : geminiApiUrl.trim();

        StringBuilder promptBuilder = new StringBuilder();
        promptBuilder.append(SYSTEM_INSTRUCTION).append("\n\n");

        if (request.history() != null && !request.history().isEmpty()) {
            promptBuilder.append("Lịch sử hội thoại gần đây:\n");
            for (AiConsultationRequest.ChatHistoryItem item : request.history()) {
                if (item != null && item.text() != null && !item.text().isBlank()) {
                    String speaker = "user".equalsIgnoreCase(item.role()) ? "Người dùng" : "Trợ lý";
                    promptBuilder.append("- ").append(speaker).append(": ").append(item.text().trim()).append("\n");
                }
            }
            promptBuilder.append("\n");
        }

        promptBuilder.append("Câu hỏi hiện tại của người dùng: ").append(request.prompt().trim());

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-goog-api-key", apiKey);

        GeminiRequest.Part part = new GeminiRequest.Part(promptBuilder.toString());
        GeminiRequest.Content content = new GeminiRequest.Content(List.of(part));
        GeminiRequest body = new GeminiRequest(List.of(content));

        HttpEntity<GeminiRequest> entity = new HttpEntity<>(body, headers);

        try {
            ResponseEntity<GeminiResponse> response = restTemplate.postForEntity(endpoint, entity, GeminiResponse.class);
            GeminiResponse resBody = response.getBody();
            if (resBody != null
                    && resBody.candidates() != null
                    && !resBody.candidates().isEmpty()
                    && resBody.candidates().get(0).content() != null
                    && resBody.candidates().get(0).content().parts() != null
                    && !resBody.candidates().get(0).content().parts().isEmpty()) {
                String answer = resBody.candidates().get(0).content().parts().get(0).text();
                if (answer != null && !answer.isBlank()) {
                    return new AiConsultationResponse(answer.trim());
                }
            }
        } catch (HttpClientErrorException e) {
            log.warn("Gemini API trả về lỗi client ({}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            int status = e.getStatusCode().value();
            if (status == 400) {
                return new AiConsultationResponse("Yêu cầu gửi tới dịch vụ AI chưa đúng định dạng (400).");
            }
            if (status == 403) {
                return new AiConsultationResponse("Dịch vụ AI từ chối truy cập (403). Vui lòng kiểm tra khóa API hoặc quyền model.");
            }
            if (status == 429) {
                return new AiConsultationResponse("Hệ thống AI đang quá tải hoặc vượt hạn mức tạm thời. Bạn thử lại sau ít phút nhé.");
            }
            return new AiConsultationResponse("Không thể gọi dịch vụ AI (" + status + ").");
        } catch (RestClientException e) {
            log.error("Lỗi kết nối tới Gemini API", e);
            return new AiConsultationResponse("Hiện tại chưa kết nối được tới máy chủ AI. Bạn thử lại sau nhé.");
        }

        return new AiConsultationResponse("Không nhận được phản hồi từ Google Gemini AI.");
    }
}