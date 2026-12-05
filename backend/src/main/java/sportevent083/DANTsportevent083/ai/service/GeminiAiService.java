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
import sportevent083.DANTsportevent083.ai.entity.AiLog;
import sportevent083.DANTsportevent083.ai.repository.AiLogRepository;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

@Service
public class GeminiAiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiAiService.class);

    private static final String SYSTEM_INSTRUCTION = """
            Bạn là Bé 2 - trợ lý AI thân thiện của nền tảng thể thao SportEvent tại Việt Nam.
            Hãy trả lời ngắn gọn, rõ ràng, đúng trọng tâm bằng tiếng Việt về:
            - Cách tìm sân theo môn thể thao, tỉnh/thành (34 tỉnh/thành), định vị GPS và Google Maps.
            - Cách đặt sân, thanh toán và lưu ý đăng nhập tài khoản.
            - Cách xem, tạo đội và đăng ký tham gia các giải đấu thể thao phong trào.
            """;

    private final RestTemplate restTemplate;
    private final AiLogRepository aiLogRepository;
    private final VenueRepository venueRepository;
    private final TournamentRepository tournamentRepository;
    private final UserRepository userRepository;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent}")
    private String geminiApiUrl;

    public GeminiAiService(
            RestTemplate restTemplate,
            AiLogRepository aiLogRepository,
            VenueRepository venueRepository,
            TournamentRepository tournamentRepository,
            UserRepository userRepository) {
        this.restTemplate = restTemplate;
        this.aiLogRepository = aiLogRepository;
        this.venueRepository = venueRepository;
        this.tournamentRepository = tournamentRepository;
        this.userRepository = userRepository;
    }

    public AiConsultationResponse consult(AiConsultationRequest request) {
        return consult(request, null);
    }

    public AiConsultationResponse consult(AiConsultationRequest request, String userEmail) {
        if (request == null || request.prompt() == null || request.prompt().isBlank()) {
            return new AiConsultationResponse("Bạn vui lòng nhập câu hỏi để Bé 2 hỗ trợ nhé.");
        }

        String question = request.prompt().trim();
        AiReply reply = callGeminiOrFallback(request, question);

        saveLog(userEmail, question, reply.answer());
        return new AiConsultationResponse(reply.answer(), reply.provider());
    }

    public boolean isGeminiConfigured() {
        String key = geminiApiKey == null ? "" : geminiApiKey.trim();
        return !key.isBlank()
                && !"YOUR_GEMINI_API_KEY".equalsIgnoreCase(key)
                && !key.contains("KEY_CUA_BAN");
    }

    public List<AiLog> getHistory(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        return aiLogRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
    }

    private AiReply callGeminiOrFallback(AiConsultationRequest request, String question) {
        String apiKey = geminiApiKey == null ? "" : geminiApiKey.trim();
        if (!isGeminiConfigured()) {
            return new AiReply(buildLocalSmartReply(question), "LOCAL");
        }

        String endpoint = geminiApiUrl == null || geminiApiUrl.isBlank()
                ? "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
                : geminiApiUrl.trim();

        StringBuilder promptBuilder = new StringBuilder();
        promptBuilder.append(SYSTEM_INSTRUCTION).append("\n");
        promptBuilder.append(buildDbContextSummary()).append("\n");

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

        promptBuilder.append("Câu hỏi hiện tại của người dùng: ").append(question);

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
                    return new AiReply(answer.trim(), "GEMINI");
                }
            }
        } catch (RestClientException e) {
            log.warn("Gemini API không khả dụng ({}), chuyển sang trợ lý nội bộ SportEvent.", e.getMessage());
        }

        return new AiReply(buildLocalSmartReply(question), "LOCAL");
    }

    private record AiReply(String answer, String provider) {
    }

    private String buildDbContextSummary() {
        List<Venue> venues = availableVenues();
        List<Tournament> tournaments = findOpenTournamentsSafely();

        StringBuilder sb = new StringBuilder("Dữ liệu hiện có trên SportEvent:\n");
        sb.append("- Chỉ giới thiệu sân đã duyệt, đang hoạt động và có giá thuê hợp lệ. Không tự bịa giá, lịch trống, đánh giá hoặc thông tin đối tác.\n");
        sb.append("- Số sân đang hoạt động: ").append(venues.size()).append("\n");
        venues.stream().limit(5).forEach(v -> sb.append("  + ")
                .append(v.getName()).append(" (").append(v.getSportName()).append(") - ")
                .append(v.getAddress()).append(" - Giá: ")
                .append(Math.round(v.getPricePerHour())).append("đ/giờ\n"));
        sb.append("- Số giải đấu đang mở: ").append(tournaments.size()).append("\n");
        tournaments.stream().limit(5).forEach(t -> sb.append("  + ")
                .append(t.getName()).append(" (").append(t.getSport()).append(") tại ")
                .append(t.getLocation()).append("\n"));
        return sb.toString();
    }

    private String buildLocalSmartReply(String question) {
        String q = normalize(question);
        List<Venue> venues = availableVenues();
        List<Tournament> tournaments = findOpenTournamentsSafely();

        if (q.contains("dat san") || q.contains("khung gio") || q.contains("thanh toan")) {
            return "Để đặt sân trên SportEvent:\n"
                    + "1. Đăng nhập tài khoản Khách hàng.\n"
                    + "2. Vào mục Đặt sân (/venues), lọc theo môn thể thao hoặc tỉnh/thành.\n"
                    + "3. Chọn sân muốn đặt -> chọn ngày và khung giờ còn trống.\n"
                    + "4. Chọn phương thức thanh toán đang được hiển thị và xác nhận đơn.\n"
                    + (venues.isEmpty()
                    ? "Danh sách sân đang được đồng bộ; bạn có thể mở mục Đặt sân để xem dữ liệu mới nhất."
                    : "Hiện hệ thống đang có " + venues.size() + " sân đã được duyệt.");
        }

        if (q.contains("giai dau") || q.contains("dang ky giai") || q.contains("doi")) {
            StringBuilder sb = new StringBuilder("Để đăng ký giải đấu:\n"
                    + "1. Đăng nhập tài khoản và vào mục Giải đấu (/tournaments).\n"
                    + "2. Chọn giải đang 'Đang mở đăng ký', nhấn 'Đăng ký ngay'.\n"
                    + "3. Điền Tên đội, Trưởng đoàn, SĐT, Hạng mục và Hình thức lệ phí.\n");
            if (!tournaments.isEmpty()) {
                sb.append("\nMột số giải đấu nổi bật đang mở:\n");
                tournaments.stream().limit(3).forEach(t -> sb.append("• ")
                        .append(t.getName()).append(" (").append(t.getSport()).append(")\n"));
            }
            return sb.toString().trim();
        }

        if (q.contains("gps") || q.contains("gan") || q.contains("vi tri") || q.contains("google maps")) {
            return "Sau khi đăng nhập, SportEvent sẽ xin quyền định vị của trình duyệt; nếu đã cấp quyền, trang chủ tự nhận khu vực và xếp sân gần nhất. "
                    + "Bạn cũng có thể nhấn nút 'Định vị GPS' trên thanh đầu trang để lấy lại vị trí. "
                    + "Hệ thống sẽ tự động nhận diện tỉnh/thành, tính khoảng cách (km) tới từng sân và tạo nút chỉ đường Google Maps trực tiếp!";
        }

        if (q.contains("san") || q.contains("bong da") || q.contains("cau long") || q.contains("pickleball") || q.contains("gia")) {
            List<Venue> matched = venues.stream()
                    .filter(v -> q.contains(normalize(v.getSportName()))
                            || q.contains(normalize(v.getProvinceName()))
                            || (q.contains("bong da") && "football".equalsIgnoreCase(v.getSportKey()))
                            || (q.contains("cau long") && "badminton".equalsIgnoreCase(v.getSportKey()))
                            || (q.contains("pickleball") && "pickleball".equalsIgnoreCase(v.getSportKey())))
                    .limit(3)
                    .toList();
            if (matched.isEmpty()) {
                matched = venues.stream().limit(3).toList();
            }
            if (!matched.isEmpty()) {
                StringBuilder sb = new StringBuilder("Bé 2 gợi ý một số sân thể thao phù hợp trên hệ thống:\n");
                for (Venue v : matched) {
                    sb.append("• ").append(v.getName())
                            .append(" (").append(v.getSportName()).append(") — ")
                            .append(String.format("%,d", Math.round(v.getPricePerHour()))).append("đ/giờ\n")
                            .append("  📍 ").append(v.getAddress()).append("\n");
                }
                sb.append("Bạn có thể nhấn 'Đặt sân' ngay trên thẻ sân hoặc xem chỉ đường Google Maps nhé!");
                return sb.toString();
            }
        }

        if (q.contains("mua") || q.contains("shop") || q.contains("cua hang") || q.contains("dung cu")) {
            return "SportEvent có Cửa hàng dụng cụ thể thao (/shop) cung cấp vợt cầu lông, vợt Pickleball, giày bóng đá và phụ kiện chính hãng. Bạn chỉ cần đăng nhập để đặt mua trực tuyến!";
        }

        return "Xin chào! Mình là Bé 2 🤖. Hiện SportEvent có " + venues.size()
                + " sân thể thao đã kiểm duyệt và " + tournaments.size()
                + " giải đấu đang hoạt động.\nBạn có thể hỏi mình về: cách đặt sân, tìm sân gần bạn (GPS), đăng ký giải đấu, hoặc cửa hàng dụng cụ thể thao!";
    }

    private List<Venue> findApprovedVenuesSafely() {
        try {
            return venueRepository.findByStatus(VenueStatus.APPROVED);
        } catch (RuntimeException e) {
            log.warn("Không đọc được danh sách sân cho chatbot: {}", e.getMessage());
            return List.of();
        }
    }

    private List<Venue> availableVenues() {
        return findApprovedVenuesSafely().stream()
                .filter(Venue::isActive)
                .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .toList();
    }

    private List<Tournament> findOpenTournamentsSafely() {
        try {
            return tournamentRepository.findByStatusIn(
                    List.of(TournamentStatus.OPEN, TournamentStatus.APPROVED, TournamentStatus.ONGOING));
        } catch (RuntimeException e) {
            log.warn("Không đọc được danh sách giải cho chatbot: {}", e.getMessage());
            return List.of();
        }
    }

    private void saveLog(String userEmail, String prompt, String response) {
        try {
            AiLog logEntry = new AiLog();
            if (userEmail != null && !userEmail.isBlank()) {
                userRepository.findByEmailIgnoreCase(userEmail.trim())
                        .ifPresent(u -> logEntry.setUserId(u.getId()));
            }
            logEntry.setPrompt(prompt);
            logEntry.setResponse(response);
            aiLogRepository.save(logEntry);
        } catch (Exception e) {
            log.warn("Không thể lưu lịch sử chat AI: {}", e.getMessage());
        }
    }

    private String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .trim();
    }
}
