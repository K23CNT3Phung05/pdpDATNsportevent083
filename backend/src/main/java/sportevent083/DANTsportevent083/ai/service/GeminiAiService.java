package sportevent083.DANTsportevent083.ai.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.dto.GeminiRequest;
import sportevent083.DANTsportevent083.ai.dto.GeminiResponse;
import sportevent083.DANTsportevent083.ai.entity.AiLog;
import sportevent083.DANTsportevent083.ai.repository.AiLogRepository;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.LoyaltySummary;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * The SportEvent chatbot, connected to Google Gemini.
 *
 * <p>Every question goes to Gemini together with (1) a system instruction holding the rules and the whole user guide
 * ({@link AssistantGuide}), (2) the recent conversation as real chat turns, and (3) live data: venues that match the
 * question, open tournaments, and the asker's own bookings, points or venues. Gemini keeps to sport and SportEvent by
 * itself. Without a key, or when Gemini fails, the answer is built here from the same guide and data.
 */
@Service
public class GeminiAiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiAiService.class);
    static final String NAME = "Trợ lý SportEvent";
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE dd/MM/yyyy", new Locale("vi", "VN"));
    private static final DateTimeFormatter DM = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");

    /** Sport aliases (normalized text) → stable sport key, and the Vietnamese name shown back. */
    private static final Map<String, String> SPORT_ALIASES = new LinkedHashMap<>();
    private static final Map<String, String> SPORT_NAMES = Map.ofEntries(
            Map.entry("football", "bóng đá"), Map.entry("badminton", "cầu lông"), Map.entry("pickleball", "pickleball"),
            Map.entry("tennis", "tennis"), Map.entry("volleyball", "bóng chuyền"), Map.entry("basketball", "bóng rổ"),
            Map.entry("table-tennis", "bóng bàn"), Map.entry("swimming", "bơi lội"), Map.entry("billiards", "bi-a"),
            Map.entry("golf", "golf"), Map.entry("running", "chạy bộ"));
    static {
        for (String a : List.of("bong da", "da bong", "da banh", "futsal", "san co", "co nhan tao", "football", "soccer")) SPORT_ALIASES.put(a, "football");
        for (String a : List.of("cau long", "badminton")) SPORT_ALIASES.put(a, "badminton");
        SPORT_ALIASES.put("pickleball", "pickleball");
        for (String a : List.of("tennis", "quan vot")) SPORT_ALIASES.put(a, "tennis");
        SPORT_ALIASES.put("bong chuyen", "volleyball");
        for (String a : List.of("bong ro", "basketball")) SPORT_ALIASES.put(a, "basketball");
        for (String a : List.of("bong ban", "ping pong", "pingpong")) SPORT_ALIASES.put(a, "table-tennis");
        for (String a : List.of("ho boi", "boi loi", "di boi", "swimming")) SPORT_ALIASES.put(a, "swimming");
        for (String a : List.of("bi a", "bida", "billiard", "billiards")) SPORT_ALIASES.put(a, "billiards");
        SPORT_ALIASES.put("golf", "golf");
        for (String a : List.of("chay bo", "running")) SPORT_ALIASES.put(a, "running");
    }

    /** Common ways people name the big cities. */
    private static final Map<String, String> CITY_ALIASES = Map.ofEntries(
            Map.entry("hcm", "TP. Hồ Chí Minh"), Map.entry("tphcm", "TP. Hồ Chí Minh"), Map.entry("tp hcm", "TP. Hồ Chí Minh"),
            Map.entry("sai gon", "TP. Hồ Chí Minh"), Map.entry("saigon", "TP. Hồ Chí Minh"), Map.entry("ho chi minh", "TP. Hồ Chí Minh"),
            Map.entry("hn", "Hà Nội"), Map.entry("ha noi", "Hà Nội"), Map.entry("hanoi", "Hà Nội"),
            Map.entry("da nang", "Đà Nẵng"), Map.entry("danang", "Đà Nẵng"), Map.entry("can tho", "Cần Thơ"),
            Map.entry("hai phong", "Hải Phòng"), Map.entry("hue", "Huế"));

    /** Words that place a question inside our domain when no guide section matched. */
    private static final List<String> DOMAIN_WORDS = List.of(
            "san", "the thao", "the duc", "gio choi", "thanh toan", "tran", "cau thu", "bong", "choi", "tap", "huan luyen");
    /** Sport know-how that only Gemini answers well. */
    private static final List<String> KNOWLEDGE_WORDS = List.of(
            "luat choi", "luat thi dau", "luat", "viet vi", "ky thuat", "cach cam vot", "cach choi", "meo choi", "khoi dong",
            "chan thuong", "bai tap", "tap luyen", "dinh duong", "chien thuat", "doi hinh");
    /** "Show me courts" is not meant when the question asks how to do something. */
    private static final List<String> HOW_TO_WORDS = List.of(
            "giai dau", "giai", "lam sao", "cach", "the nao", "huong dan", "mua", "dung cu", "thue vot", "huy", "coc", "check in",
            "quy tac", "khoa", "doanh thu", "them san", "sua san");
    /** The asker wants their own records. */
    private static final List<String> PERSONAL_WORDS = List.of(
            "lich cua toi", "lich cua minh", "toi da dat", "minh da dat", "lich sap toi", "lich hom nay", "diem cua toi", "diem cua minh",
            "toi co bao nhieu diem", "hang cua toi", "voucher cua toi", "san cua toi", "giai cua toi");

    private static final Pattern MAX_PRICE = Pattern.compile("(duoi|toi da|khong qua|it hon|re hon|<)\\s*(\\d{2,7})\\s*(k|nghin|ngan|000|d|dong)?");

    private final RestTemplate restTemplate;
    private final AiLogRepository aiLogRepository;
    private final VenueRepository venueRepository;
    private final TournamentRepository tournamentRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final LoyaltyService loyaltyService;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;
    @Value("${gemini.model:gemini-3.8-flash}")
    private String geminiModel = "gemini-3.8-flash";
    /** Full endpoint override (e.g. a proxy); empty means the official endpoint for {@link #geminiModel}. */
    @Value("${gemini.api.url:}")
    private String geminiApiUrl;
    @Value("${app.booking.cancel-before-hours:3}")
    private int cancelBeforeHours = 3;
    @Value("${app.booking.hold-minutes:10}")
    private int holdMinutes = 10;
    @Value("${app.booking.max-repeat-weeks:8}")
    private int maxRepeatWeeks = 8;

    private volatile AssistantGuide guide;

    public GeminiAiService(RestTemplate restTemplate, AiLogRepository aiLogRepository, VenueRepository venueRepository,
                           TournamentRepository tournamentRepository, UserRepository userRepository,
                           BookingRepository bookingRepository, LoyaltyService loyaltyService) {
        this.restTemplate = restTemplate;
        this.aiLogRepository = aiLogRepository;
        this.venueRepository = venueRepository;
        this.tournamentRepository = tournamentRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.loyaltyService = loyaltyService;
    }

    public AiConsultationResponse consult(AiConsultationRequest request, String userEmail) {
        if (request == null || request.prompt() == null || request.prompt().isBlank()) {
            return new AiConsultationResponse("Bạn nhập câu hỏi để mình hỗ trợ nhé.");
        }
        String question = request.prompt().trim();
        User user = userEmail == null ? null : userRepository.findByEmailIgnoreCase(userEmail.trim()).orElse(null);
        Ctx ctx = context(request, question, user);

        AiConsultationResponse reply = askGemini(request, question, ctx);
        if (reply == null) reply = new AiConsultationResponse(localReply(ctx), "LOCAL");
        saveLog(user, question, reply.answer());
        return reply;
    }

    public boolean isGeminiConfigured() {
        String key = geminiApiKey == null ? "" : geminiApiKey.trim();
        return !key.isBlank() && !"YOUR_GEMINI_API_KEY".equalsIgnoreCase(key) && !key.contains("KEY_CUA_BAN");
    }

    public String model() { return geminiModel == null || geminiModel.isBlank() ? "gemini-3.8-flash" : geminiModel.trim(); }

    public List<AiLog> getHistory(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        return aiLogRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
    }

    AssistantGuide guide() {
        if (guide == null) guide = new AssistantGuide(new AssistantGuide.Rules(cancelBeforeHours, holdMinutes, maxRepeatWeeks));
        return guide;
    }

    // ------------------------------------------------------------------ understanding the question

    /** What the asker is looking for, read from the question (and from the previous question for follow-ups). */
    record VenueQuery(String sportKey, String province, Double maxPrice, boolean near) {
        boolean isEmpty() { return sportKey == null && province == null && maxPrice == null && !near; }
    }

    /** Everything known about one question. q is the accent-free text used for matching. */
    record Ctx(String q, User user, String page, VenueQuery query, Double lat, Double lng, List<Venue> venues, List<Venue> matches) {
        boolean located() { return lat != null && lng != null; }
        UserRole role() { return user == null ? null : user.getRole(); }
    }

    private Ctx context(AiConsultationRequest request, String question, User user) {
        String q = SportKeys.normalize(question);
        List<Venue> venues = availableVenues();
        VenueQuery query = parseQuery(q, venues);
        // Follow-up such as "còn ở Hà Nội thì sao?" keeps the sport (or area) of the previous question.
        String previous = lastUserMessage(request);
        if (previous != null && !query.isEmpty()) {
            VenueQuery before = parseQuery(SportKeys.normalize(previous), venues);
            query = new VenueQuery(query.sportKey() != null ? query.sportKey() : before.sportKey(),
                    query.province() != null ? query.province() : before.province(),
                    query.maxPrice() != null ? query.maxPrice() : before.maxPrice(), query.near());
        }
        Double lat = validLat(request.lat()) ? request.lat() : null;
        Double lng = validLng(request.lng()) ? request.lng() : null;
        return new Ctx(q, user, request.page(), query, lat, lng, venues, findVenues(venues, query, lat, lng, 5));
    }

    /** True when the question asks to see courts (a sport, a city, a budget or "near me") rather than how to do something. */
    boolean wantsVenues(String q, VenueQuery query) {
        return !query.isEmpty() && !any(q, HOW_TO_WORDS.toArray(String[]::new));
    }

    VenueQuery parseQuery(String q, List<Venue> venues) {
        String sport = null;
        for (Map.Entry<String, String> e : SPORT_ALIASES.entrySet()) {
            if (hasWord(q, e.getKey())) { sport = e.getValue(); break; }
        }
        String province = null;
        for (Map.Entry<String, String> e : CITY_ALIASES.entrySet()) {
            if (hasWord(q, e.getKey())) { province = e.getValue(); break; }
        }
        if (province == null) {
            for (String p : venues.stream().map(Venue::getProvinceName).filter(Objects::nonNull).distinct().toList()) {
                String n = SportKeys.normalize(p).replaceFirst("^(tp|thanh pho|tinh) ", "");
                if (!n.isBlank() && hasWord(q, n)) { province = p; break; }
            }
        }
        Double maxPrice = null;
        Matcher m = MAX_PRICE.matcher(q);
        if (m.find()) {
            double v = Double.parseDouble(m.group(2));
            String unit = m.group(3);
            maxPrice = ("k".equals(unit) || "nghin".equals(unit) || "ngan".equals(unit) || v < 1000) ? v * 1000 : v;
        }
        boolean near = any(q, "gan toi", "gan day", "gan nhat", "gan minh", "quanh day", "xung quanh", "gan nha");
        return new VenueQuery(sport, province, maxPrice, near);
    }

    private List<Venue> findVenues(List<Venue> venues, VenueQuery query, Double lat, Double lng, int limit) {
        boolean located = lat != null && lng != null;
        Comparator<Venue> order = located && (query.near() || query.province() == null)
                ? Comparator.comparingDouble(v -> distance(lat, lng, v))
                : Comparator.comparingDouble(Venue::getPricePerHour);
        return venues.stream().filter(v -> matches(v, query)).sorted(order).limit(limit).toList();
    }

    private static boolean matches(Venue v, VenueQuery query) {
        return (query.sportKey() == null || query.sportKey().equals(v.getSportKey()))
                && (query.province() == null || query.province().equals(v.getProvinceName()))
                && (query.maxPrice() == null || v.getPricePerHour() <= query.maxPrice());
    }

    // ------------------------------------------------------------------ Gemini

    /** Ask Gemini; null when it is not configured or does not answer, so the local reply is used. */
    private AiConsultationResponse askGemini(AiConsultationRequest request, String question, Ctx ctx) {
        if (!isGeminiConfigured() || restTemplate == null) return null;
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-goog-api-key", geminiApiKey.trim());
        try {
            GeminiResponse res = restTemplate.postForObject(endpoint(), new HttpEntity<>(geminiRequest(request, question, ctx), headers), GeminiResponse.class);
            String answer = res == null ? "" : res.text();
            if (!answer.isBlank()) return new AiConsultationResponse(answer, "GEMINI");
            log.warn("Gemini không trả nội dung (finish/block: {}).", res == null ? "null" : reasonOf(res));
        } catch (HttpStatusCodeException e) {
            // 400 bad request/model, 403 wrong key, 429 quota: say which, then fall back.
            log.warn("Gemini trả lỗi {} cho model {}: {}", e.getStatusCode().value(), model(), clip(e.getResponseBodyAsString(), 300));
        } catch (RestClientException e) {
            log.warn("Không gọi được Gemini ({}), dùng trả lời dự phòng.", e.getMessage());
        }
        return null;
    }

    String endpoint() {
        if (geminiApiUrl != null && !geminiApiUrl.isBlank()) return geminiApiUrl.trim();
        return "https://generativelanguage.googleapis.com/v1beta/models/" + model() + ":generateContent";
    }

    /** System instruction + conversation turns, the last one carrying the live data and the question. */
    GeminiRequest geminiRequest(AiConsultationRequest request, String question, Ctx ctx) {
        List<GeminiRequest.Content> turns = new ArrayList<>();
        if (request.history() != null) {
            List<AiConsultationRequest.ChatHistoryItem> recent = request.history().stream()
                    .filter(i -> i != null && i.text() != null && !i.text().isBlank()).toList();
            for (var item : recent.subList(Math.max(0, recent.size() - 10), recent.size())) {
                String role = "user".equalsIgnoreCase(item.role()) ? "user" : "model";
                if (turns.isEmpty() && role.equals("model")) continue; // a chat starts with the user
                String text = clip(item.text().trim(), 1500);
                int last = turns.size() - 1;
                if (last >= 0 && turns.get(last).role().equals(role)) { // Gemini wants user and model to alternate
                    turns.set(last, GeminiRequest.Content.of(role, turns.get(last).parts().get(0).text() + "\n" + text));
                } else {
                    turns.add(GeminiRequest.Content.of(role, text));
                }
            }
            if (!turns.isEmpty() && turns.get(turns.size() - 1).role().equals("user")) turns.remove(turns.size() - 1);
        }
        turns.add(GeminiRequest.Content.of("user", liveData(ctx) + "\n\nCÂU HỎI: " + question));
        GeminiRequest.ThinkingConfig thinking = model().startsWith("gemini-3") ? new GeminiRequest.ThinkingConfig("low") : null;
        return new GeminiRequest(GeminiRequest.Content.of(null, systemInstruction(ctx.role())), turns,
                new GeminiRequest.GenerationConfig(2048, thinking));
    }

    String systemInstruction(UserRole role) {
        return """
                Bạn là "%s", chatbot của SportEvent (nền tảng đặt sân thể thao và giải đấu phong trào tại Việt Nam), chạy trên Google Gemini.
                Người đang hỏi là %s.

                PHẠM VI
                - Trả lời mọi câu hỏi về: cách dùng SportEvent (theo HƯỚNG DẪN bên dưới), sân, giá, lịch đặt, giải đấu, và kiến thức thể thao nói chung
                  (luật chơi, kỹ thuật, chiến thuật, tập luyện, khởi động, phòng chấn thương, dinh dưỡng cơ bản, chọn dụng cụ).
                - Câu hỏi ngoài thể thao và SportEvent (chính trị, lập trình, bài tập ở trường, tài chính, chuyện riêng...): từ chối lịch sự trong 1-2 câu và gợi ý một câu hỏi phù hợp.
                - Chấn thương nặng hoặc vấn đề sức khỏe: khuyên gặp bác sĩ, không chẩn đoán.

                CÁCH TRẢ LỜI
                - Tiếng Việt, thân thiện, đi thẳng vào việc. Hướng dẫn thao tác thì ghi từng bước, gọi đúng tên menu/nút như trong HƯỚNG DẪN.
                - Ưu tiên phần hướng dẫn dành cho vai trò của người hỏi; nếu họ hỏi việc của vai trò khác thì nói rõ việc đó do ai làm.
                - Dùng DỮ LIỆU đi kèm câu hỏi cho các thông tin cụ thể (sân, giá, giải, lịch của người hỏi). Tuyệt đối không bịa tên sân, giá, giờ trống,
                  khuyến mãi, số điện thoại hay trạng thái lịch. Không có trong dữ liệu thì nói chưa có và chỉ chỗ xem trên web.
                - Khi nêu sân hoặc giải, ghi đường dẫn dạng /venues/{id} hoặc /tournaments/{id} để người dùng bấm vào.
                - Trình bày gọn: đoạn ngắn, gạch đầu dòng "- " khi liệt kê, có thể in đậm vài chữ quan trọng bằng **...**. Không dùng bảng, tiêu đề # hay code.
                - Độ dài vừa đủ: câu đơn giản 2-4 câu; hướng dẫn hoặc kiến thức thể thao có thể dài hơn nhưng không quá khoảng 250 từ.
                - Không bao giờ hỏi mật khẩu, mã OTP hay thông tin thẻ ngân hàng.

                HƯỚNG DẪN SỬ DỤNG SPORTEVENT
                %s
                """.formatted(NAME, role == null ? "khách chưa đăng nhập" : AssistantGuide.label(AssistantGuide.audienceOf(role)),
                guide().asInstruction(role));
    }

    /** Facts for this one question: time, where the asker is, matching venues, open tournaments and their own records. */
    String liveData(Ctx ctx) {
        StringBuilder d = new StringBuilder("DỮ LIỆU HIỆN TẠI (chỉ dùng khi liên quan tới câu hỏi):\n");
        d.append("- Bây giờ: ").append(LocalDateTime.now().format(HM)).append(", ").append(LocalDate.now().format(DAY)).append('\n');
        if (ctx.page() != null && !ctx.page().isBlank()) d.append("- Người hỏi đang xem trang: ").append(clip(ctx.page(), 120)).append('\n');
        d.append("- Người hỏi: ").append(ctx.user() == null ? "chưa đăng nhập" : ctx.user().getFullName() + " (" + AssistantGuide.label(AssistantGuide.audienceOf(ctx.role())) + ")").append('\n');
        String mine = personalData(ctx.user());
        if (!mine.isBlank()) d.append(mine);

        d.append("- Có ").append(ctx.venues().size()).append(" sân đang nhận đặt. Theo môn: ").append(countBy(ctx.venues(), Venue::getSportName))
                .append(". Theo tỉnh/thành: ").append(countBy(ctx.venues(), Venue::getProvinceName)).append('\n');
        List<Venue> shown = ctx.matches().isEmpty() && ctx.query().isEmpty() ? ctx.venues().stream().limit(5).toList() : ctx.matches();
        if (!shown.isEmpty()) {
            d.append("- Sân ").append(ctx.query().isEmpty() ? "tiêu biểu" : "khớp câu hỏi")
                    .append(ctx.located() ? " (xếp theo khoảng cách tới người hỏi)" : "").append(":\n");
            for (Venue v : shown) {
                d.append("  + /venues/").append(v.getId()).append(" ").append(v.getName()).append(" | ").append(v.getSportName())
                        .append(" | từ ").append(vnd(v.getPricePerHour())).append("/giờ | ").append(v.getAddress());
                if (ctx.located() && v.getLatitude() != null) d.append(" | cách ").append(km(distance(ctx.lat(), ctx.lng(), v)));
                d.append('\n');
            }
        } else if (!ctx.query().isEmpty()) {
            d.append("- Không có sân nào khớp yêu cầu.\n");
        }
        if (ctx.query().near() && !ctx.located()) d.append("- Người hỏi chưa chia sẻ vị trí: hướng dẫn bật quyền vị trí trong trình duyệt.\n");
        List<Tournament> tournaments = openTournaments();
        d.append(tournaments.isEmpty() ? "- Chưa có giải nào mở đăng ký.\n" : "- Giải đang mở đăng ký:\n");
        tournaments.stream().limit(5).forEach(t -> d.append("  + /tournaments/").append(t.getId()).append(" ").append(t.getName())
                .append(" (").append(t.getSport()).append(") tại ").append(t.getLocation())
                .append(t.getStartDate() != null ? ", bắt đầu " + t.getStartDate().format(DM) : "").append('\n'));
        return d.toString();
    }

    /** The asker's own records, so "lịch của tôi", "tôi có bao nhiêu điểm", "hôm nay sân có mấy lịch" get real answers. */
    String personalData(User user) {
        if (user == null || bookingRepository == null) return "";
        StringBuilder d = new StringBuilder();
        try {
            LocalDate today = LocalDate.now();
            switch (user.getRole()) {
                case CUSTOMER -> {
                    List<Booking> upcoming = bookingRepository.findByUserId(user.getId()).stream()
                            .filter(b -> b.getBookingDate() != null && !b.getBookingDate().isBefore(today))
                            .filter(b -> b.getStatus() == BookingStatus.PENDING || b.getStatus() == BookingStatus.CONFIRMED)
                            .sorted(Comparator.comparing(Booking::getBookingDate).thenComparing(Booking::getStartTime, Comparator.nullsLast(Comparator.naturalOrder())))
                            .limit(5).toList();
                    d.append("- Lịch sắp tới của bạn: ").append(upcoming.isEmpty() ? "không có" : "").append('\n');
                    Map<Long, String> names = venueNames(upcoming.stream().map(Booking::getVenueId).toList());
                    for (Booking b : upcoming) {
                        LocalDateTime until = BookingResponse.cancellableUntil(b);
                        d.append("  + ").append(b.getBookingCode()).append(" | ").append(names.getOrDefault(b.getVenueId(), "sân"))
                                .append(" | ").append(b.getBookingDate().format(DM)).append(' ').append(b.getTimeSlot())
                                .append(" | ").append(b.getStatus() == BookingStatus.PENDING ? "chờ xác nhận" : "đã xác nhận")
                                .append(" | ").append(stageText(BookingResponse.paymentStage(b)))
                                .append(until != null && until.isAfter(LocalDateTime.now()) ? " | tự hủy được tới " + until.format(HM) + " " + until.format(DM) : " | đã quá hạn tự hủy")
                                .append('\n');
                    }
                    if (loyaltyService != null) {
                        LoyaltySummary s = loyaltyService.summary(user.getEmail());
                        d.append("- Điểm của bạn: ").append(s.balance()).append(" điểm, hạng ").append(s.tier().name())
                                .append(s.nextTier() != null ? ", còn " + s.pointsToNextTier() + " điểm lên hạng " + s.nextTier().name() : "")
                                .append(", ").append(s.vouchers().stream().filter(v -> "AVAILABLE".equals(v.status())).count()).append(" voucher còn dùng được\n");
                    }
                }
                case OWNER -> {
                    List<Venue> mine = venueRepository.findByOwnerId(user.getId());
                    List<Booking> bookings = mine.isEmpty() ? List.of()
                            : bookingRepository.findByVenueIdInOrderByCreatedAtDesc(mine.stream().map(Venue::getId).toList());
                    long todayCount = bookings.stream().filter(b -> today.equals(b.getBookingDate()) && b.getStatus() != BookingStatus.CANCELLED).count();
                    long pending = bookings.stream().filter(b -> b.getStatus() == BookingStatus.PENDING).count();
                    long claimed = bookings.stream().filter(b -> "TRANSFER_CLAIMED".equals(BookingResponse.paymentStage(b))).count();
                    double unpaid = bookings.stream().filter(b -> b.getStatus() == BookingStatus.COMPLETED && b.getPaymentStatus() != PaymentStatus.SUCCESS)
                            .mapToDouble(b -> b.getTotalPrice() == null ? 0 : b.getTotalPrice()).sum();
                    d.append("- Sân của bạn: ").append(mine.stream().map(v -> v.getName() + " (" + statusVi(v.getStatus().name()) + (v.isActive() ? "" : ", ngừng KD") + ")")
                                    .collect(Collectors.joining(", "))).append('\n')
                            .append("- Hôm nay có ").append(todayCount).append(" lịch; ").append(pending).append(" lịch chờ xác nhận; ")
                            .append(claimed).append(" khách báo đã chuyển cọc chờ kiểm tra; lịch đã chơi chưa thu: ").append(vnd(unpaid)).append('\n')
                            .append("- Tài khoản nhận cọc: ").append(user.getBankAccountNo() == null || user.getBankAccountNo().isBlank() ? "chưa có" : "đã có").append('\n');
                }
                case ORGANIZER -> {
                    List<Tournament> mine = tournamentRepository.findByOrganizerId(user.getId());
                    d.append("- Giải của bạn: ").append(mine.isEmpty() ? "chưa có" : mine.stream().limit(6)
                            .map(t -> t.getName() + " (" + statusVi(t.getStatus().name()) + ") /tournaments/" + t.getId()).collect(Collectors.joining("; "))).append('\n');
                }
                default -> { }
            }
        } catch (RuntimeException e) {
            log.warn("Không đọc được dữ liệu riêng cho trợ lý: {}", e.getMessage());
        }
        return d.toString();
    }

    private static String reasonOf(GeminiResponse res) {
        if (res.promptFeedback() != null && res.promptFeedback().blockReason() != null) return res.promptFeedback().blockReason();
        return res.candidates() == null || res.candidates().isEmpty() ? "no candidates" : res.candidates().get(0).finishReason();
    }

    private static String stageText(String stage) {
        return switch (stage) {
            case "AWAITING_TRANSFER" -> "chờ chuyển cọc";
            case "TRANSFER_CLAIMED" -> "đã báo chuyển cọc, chờ chủ sân xác nhận";
            case "DEPOSIT_PAID" -> "đã cọc";
            case "PAID" -> "đã thanh toán";
            default -> "trả tại sân";
        };
    }

    // ------------------------------------------------------------------ answers without Gemini

    String localReply(Ctx ctx) {
        String q = ctx.q();
        UserRole role = ctx.role();
        if (q.isBlank() || (q.split(" ").length <= 3 && any(q, "xin chao", "chao", "hello", "hi", "alo", "ban la ai", "cam on"))) return greeting(ctx);
        if (ctx.user() != null && any(q, PERSONAL_WORDS.toArray(String[]::new))) {
            String mine = personalData(ctx.user());
            if (!mine.isBlank()) return "Thông tin của bạn:\n" + mine.replace("- ", "• ").replace("  + ", "   – ");
        }
        if (wantsVenues(q, ctx.query())) return ctx.query().near() && !ctx.located() && ctx.query().sportKey() == null && ctx.query().province() == null
                ? "Để tìm sân gần bạn, hãy cho phép trình duyệt dùng vị trí (biểu tượng ổ khóa cạnh địa chỉ trang → Vị trí → Cho phép), rồi hỏi lại "
                + "\"sân gần tôi\". Hoặc ghi kèm môn và tỉnh/thành, ví dụ \"sân pickleball ở Cần Thơ\"."
                : venueReply(ctx);
        AssistantGuide.Section section = guide().bestFor(q, role);
        if (section != null) {
            String text = section.text();
            if (section.title().startsWith("Đăng ký giải")) text += openTournamentList();
            return text;
        }
        if (any(q, KNOWLEDGE_WORDS.toArray(String[]::new))) {
            return "Câu hỏi về luật chơi, kỹ thuật hay tập luyện được Google Gemini trả lời, nhưng máy chủ chưa bật Gemini (thiếu GEMINI_API_KEY). "
                    + "Mình vẫn hướng dẫn được cách tìm sân, đặt sân, hủy lịch, check-in, điểm thưởng và giải đấu.";
        }
        if (DOMAIN_WORDS.stream().anyMatch(w -> hasWord(q, w)) || !ctx.query().isEmpty()) return venueReply(ctx);
        return "Xin lỗi, mình chỉ hỗ trợ các câu hỏi về thể thao và cách dùng SportEvent: tìm và đặt sân, giá, hủy lịch, check-in, "
                + "ghép kèo, điểm thưởng, giải đấu, cửa hàng. Bạn thử hỏi \"sân bóng đá gần tôi\" hoặc \"cách hủy lịch\" nhé.";
    }

    private String greeting(Ctx ctx) {
        String hello = "Xin chào" + (ctx.user() != null ? " " + ctx.user().getFullName() : "") + "! Mình là " + NAME + ". ";
        return switch (AssistantGuide.audienceOf(ctx.role())) {
            case OWNER -> hello + "Mình hướng dẫn bạn dùng Kênh chủ sân: xác nhận lịch, khóa giờ, đặt hộ, check-in khách, giá theo khung giờ, "
                    + "nhận cọc VietQR, quầy hàng và xem doanh thu. Bạn cũng có thể hỏi \"hôm nay sân có mấy lịch\".";
            case ORGANIZER -> hello + "Mình hướng dẫn bạn tạo giải, duyệt đội, thu lệ phí, xếp lịch thi đấu, nhập kết quả và thuê sân cho giải.";
            case ADMIN -> hello + "Mình hướng dẫn các mục quản trị: duyệt đối tác, tài khoản, sân, giải đấu, kiểm duyệt đánh giá và khiếu nại.";
            default -> hello + "Hiện có " + ctx.venues().size() + " sân đang nhận đặt ở " + provinceCount(ctx.venues()) + " tỉnh/thành. Bạn có thể hỏi:\n"
                    + "• \"Sân cầu lông gần tôi\" hoặc \"sân bóng đá ở Đà Nẵng dưới 300k\"\n"
                    + "• Cách đặt sân, đặt cọc VietQR, hủy lịch, check-in\n"
                    + "• Đổi điểm lấy voucher, đăng ký giải đấu, ghép kèo"
                    + (ctx.user() != null ? "\n• \"Lịch của tôi\", \"điểm của tôi\"" : "");
        };
    }

    private String venueReply(Ctx ctx) {
        VenueQuery query = ctx.query();
        String what = "sân " + (query.sportKey() != null ? SPORT_NAMES.getOrDefault(query.sportKey(), query.sportKey()) : "thể thao")
                + (query.province() != null ? " ở " + query.province() : "")
                + (query.maxPrice() != null ? " giá từ " + vnd(query.maxPrice()) + " trở xuống" : "");
        if (ctx.matches().isEmpty()) {
            StringBuilder sb = new StringBuilder("Hiện chưa có " + what + " trên SportEvent.");
            if (query.sportKey() != null) {
                Map<String, Long> byProvince = ctx.venues().stream().filter(v -> query.sportKey().equals(v.getSportKey()))
                        .filter(v -> v.getProvinceName() != null)
                        .collect(Collectors.groupingBy(Venue::getProvinceName, TreeMap::new, Collectors.counting()));
                if (!byProvince.isEmpty()) {
                    sb.append(" Môn này đang có sân ở: ").append(byProvince.entrySet().stream()
                            .sorted(Map.Entry.<String, Long>comparingByValue().reversed()).limit(6)
                            .map(e -> e.getKey() + " (" + e.getValue() + ")").collect(Collectors.joining(", "))).append('.');
                }
            }
            return sb.append("\nBạn thử đổi khu vực, mức giá, hoặc mở trang Tìm sân để lọc chi tiết hơn.").toString();
        }
        long total = ctx.venues().stream().filter(v -> matches(v, query)).count();
        boolean byDistance = ctx.located() && (query.near() || query.province() == null);
        StringBuilder sb = new StringBuilder("Có " + total + " " + what + ". ").append(byDistance ? "Gần bạn nhất:\n" : "Giá tốt nhất:\n");
        for (Venue v : ctx.matches().subList(0, Math.min(3, ctx.matches().size()))) {
            sb.append("• ").append(v.getName()).append(" (").append(v.getSportName()).append(") — từ ").append(vnd(v.getPricePerHour())).append("/giờ");
            if (ctx.located() && v.getLatitude() != null) sb.append(" — cách ").append(km(distance(ctx.lat(), ctx.lng(), v)));
            sb.append("\n  ").append(v.getAddress()).append("\n  /venues/").append(v.getId()).append('\n');
        }
        if (query.near() && !ctx.located()) sb.append("(Bật quyền vị trí để mình xếp theo khoảng cách thật.)\n");
        return sb.append("Giá thực tế đổi theo khung giờ (sáng và trưa ngày thường thường rẻ hơn).").toString();
    }

    private String openTournamentList() {
        List<Tournament> tournaments = openTournaments();
        if (tournaments.isEmpty()) return "\nHiện chưa có giải nào mở đăng ký.";
        return "\nĐang mở đăng ký:" + tournaments.stream().limit(3)
                .map(t -> "\n• " + t.getName() + " (" + t.getSport() + ") — /tournaments/" + t.getId()).collect(Collectors.joining());
    }

    // ------------------------------------------------------------------ data helpers

    private List<Venue> availableVenues() {
        if (venueRepository == null) return List.of();
        try {
            return venueRepository.findByStatus(VenueStatus.APPROVED).stream()
                    .filter(Venue::isActive)
                    .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                    .filter(v -> v.getLatitude() != null && v.getLongitude() != null) // same rule as the public venue list
                    .toList();
        } catch (RuntimeException e) {
            log.warn("Không đọc được danh sách sân cho trợ lý: {}", e.getMessage());
            return List.of();
        }
    }

    private Map<Long, String> venueNames(List<Long> ids) {
        return venueRepository.findAllById(ids.stream().distinct().toList()).stream().collect(Collectors.toMap(Venue::getId, Venue::getName));
    }

    private List<Tournament> openTournaments() {
        if (tournamentRepository == null) return List.of();
        try {
            return tournamentRepository.findByStatusIn(List.of(TournamentStatus.OPEN));
        } catch (RuntimeException e) {
            log.warn("Không đọc được danh sách giải cho trợ lý: {}", e.getMessage());
            return List.of();
        }
    }

    private void saveLog(User user, String prompt, String response) {
        try {
            AiLog entry = new AiLog();
            if (user != null) entry.setUserId(user.getId());
            entry.setPrompt(prompt);
            entry.setResponse(response);
            aiLogRepository.save(entry);
        } catch (Exception e) {
            log.warn("Không thể lưu lịch sử chat AI: {}", e.getMessage());
        }
    }

    private static String lastUserMessage(AiConsultationRequest request) {
        if (request.history() == null) return null;
        List<AiConsultationRequest.ChatHistoryItem> items = request.history();
        for (int i = items.size() - 1; i >= 0; i--) {
            var it = items.get(i);
            if (it != null && "user".equalsIgnoreCase(it.role()) && it.text() != null && !it.text().isBlank()) return it.text();
        }
        return null;
    }

    private static String countBy(List<Venue> venues, Function<Venue, String> key) {
        return venues.stream().map(key).filter(Objects::nonNull)
                .collect(Collectors.groupingBy(s -> s, Collectors.counting())).entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> e.getKey() + " " + e.getValue()).collect(Collectors.joining(", "));
    }

    private static long provinceCount(List<Venue> venues) {
        return venues.stream().map(Venue::getProvinceName).filter(Objects::nonNull).distinct().count();
    }

    private static double distance(double lat, double lng, Venue v) {
        if (v.getLatitude() == null || v.getLongitude() == null) return Double.MAX_VALUE;
        double r = Math.PI / 180;
        double h = Math.pow(Math.sin((v.getLatitude() - lat) * r / 2), 2)
                + Math.cos(lat * r) * Math.cos(v.getLatitude() * r) * Math.pow(Math.sin((v.getLongitude() - lng) * r / 2), 2);
        return 12742 * Math.asin(Math.sqrt(h));
    }

    private static String km(double d) {
        return d < 1 ? Math.round(d * 1000) + " m" : String.format(Locale.ROOT, d < 10 ? "%.1f km" : "%.0f km", d);
    }

    private static final Map<String, String> STATUS_VI = Map.of(
            "PENDING", "chờ duyệt", "APPROVED", "đã duyệt", "REJECTED", "bị từ chối", "OPEN", "mở đăng ký",
            "UPCOMING", "sắp diễn ra", "ONGOING", "đang diễn ra", "COMPLETED", "đã kết thúc", "CANCELLED", "đã hủy");

    private static String statusVi(String status) {
        return STATUS_VI.getOrDefault(status, status);
    }

    private static String vnd(double amount) {
        return String.format(Locale.ROOT, "%,d", Math.round(amount)).replace(',', '.') + "đ";
    }

    private static String clip(String s, int max) { return s == null ? "" : s.length() > max ? s.substring(0, max) + "…" : s; }

    private static boolean validLat(Double v) { return v != null && v >= 8 && v <= 24; }   // Vietnam only
    private static boolean validLng(Double v) { return v != null && v >= 102 && v <= 110; }

    private static boolean any(String text, String... phrases) {
        for (String p : phrases) if (hasWord(text, p)) return true;
        return false;
    }

    /** True when the normalized text contains the phrase as whole words ("huy" matches "huy lich", not "huyen"). */
    static boolean hasWord(String text, String phrase) {
        return (" " + text + " ").contains(" " + phrase + " ");
    }
}
