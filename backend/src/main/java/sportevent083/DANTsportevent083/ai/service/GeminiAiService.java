package sportevent083.DANTsportevent083.ai.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationRequest;
import sportevent083.DANTsportevent083.ai.dto.AiConsultationResponse;
import sportevent083.DANTsportevent083.ai.dto.GeminiRequest;
import sportevent083.DANTsportevent083.ai.dto.GeminiResponse;
import sportevent083.DANTsportevent083.ai.entity.AiLog;
import sportevent083.DANTsportevent083.ai.repository.AiLogRepository;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.service.CheckInService;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * "Bé 2", the SportEvent assistant. It only talks about sport and this platform (finding and booking courts, prices,
 * cancelling, check-in, points, tournaments, the shop, becoming a partner) and answers from the live database.
 * Off-topic questions get a polite refusal. With a Gemini key the answer is written by Gemini under the same rules and
 * the same data; without one (or when Gemini fails) a rule-based reply is built here.
 */
@Service
public class GeminiAiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiAiService.class);

    enum Topic { GREETING, PRICE, LOYALTY, CANCEL, RECURRING, CHECKIN, BOOKING, DEPOSIT, PICKUP, TOURNAMENT, LOCATION, SHOP, PARTNER, VENUE, SPORT_KNOWLEDGE, OFF_TOPIC }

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

    /** Words that place a question inside our domain even when no specific topic matched. */
    private static final List<String> DOMAIN_WORDS = List.of(
            "san", "the thao", "the duc", "dat lich", "lich dat", "gio choi", "khung gio", "thanh toan", "voucher",
            "diem", "giai", "doi bong", "tran", "thi dau", "cau thu", "vot", "bong", "choi", "tap", "huan luyen", "sportevent", "be 2",
            "chu san", "check in", "checkin", "qr", "ma lich", "huy", "tai khoan", "dang nhap", "dang ky", "khuyen mai", "giam gia", "ban to chuc");

    private static final Pattern MAX_PRICE = Pattern.compile("(duoi|toi da|khong qua|it hon|re hon|<)\\s*(\\d{2,7})\\s*(k|nghin|ngan|000|d|dong)?");

    private final RestTemplate restTemplate;
    private final AiLogRepository aiLogRepository;
    private final VenueRepository venueRepository;
    private final TournamentRepository tournamentRepository;
    private final UserRepository userRepository;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent}")
    private String geminiApiUrl;

    @Value("${app.booking.cancel-before-hours:3}")
    private int cancelBeforeHours;

    @Value("${app.booking.hold-minutes:10}")
    private int holdMinutes = 10;

    public GeminiAiService(RestTemplate restTemplate, AiLogRepository aiLogRepository, VenueRepository venueRepository,
                           TournamentRepository tournamentRepository, UserRepository userRepository) {
        this.restTemplate = restTemplate;
        this.aiLogRepository = aiLogRepository;
        this.venueRepository = venueRepository;
        this.tournamentRepository = tournamentRepository;
        this.userRepository = userRepository;
    }

    public AiConsultationResponse consult(AiConsultationRequest request, String userEmail) {
        if (request == null || request.prompt() == null || request.prompt().isBlank()) {
            return new AiConsultationResponse("Bạn vui lòng nhập câu hỏi để Bé 2 hỗ trợ nhé.");
        }
        String question = request.prompt().trim();
        Ctx ctx = context(request, question);

        AiReply reply;
        if (ctx.topic() == Topic.OFF_TOPIC) {
            reply = new AiReply(offTopicReply(), "LOCAL"); // never sent to Gemini: stays on our subject and costs nothing
        } else {
            reply = callGemini(request, question, ctx);
            if (reply == null) reply = new AiReply(localReply(ctx), "LOCAL");
        }
        saveLog(userEmail, question, reply.answer());
        return new AiConsultationResponse(reply.answer(), reply.provider());
    }

    public boolean isGeminiConfigured() {
        String key = geminiApiKey == null ? "" : geminiApiKey.trim();
        return !key.isBlank() && !"YOUR_GEMINI_API_KEY".equalsIgnoreCase(key) && !key.contains("KEY_CUA_BAN");
    }

    public List<AiLog> getHistory(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        return aiLogRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
    }

    // ------------------------------------------------------------------ understanding the question

    /** What the customer is looking for, read from the question (and from the previous question for follow-ups). */
    record VenueQuery(String sportKey, String province, Double maxPrice, boolean near) {
        boolean isEmpty() { return sportKey == null && province == null && maxPrice == null && !near; }
    }

    record Ctx(Topic topic, VenueQuery query, Double lat, Double lng, List<Venue> venues, List<Venue> matches) {
        boolean located() { return lat != null && lng != null; }
    }

    private Ctx context(AiConsultationRequest request, String question) {
        String q = SportKeys.normalize(question);
        List<Venue> venues = availableVenues();
        VenueQuery query = parseQuery(q, venues);
        Topic topic = topicOf(q, query);

        // Follow-up such as "còn ở Hà Nội thì sao?" keeps the sport (or area) of the previous question.
        String previous = lastUserMessage(request);
        if (previous != null && (topic == Topic.VENUE || topic == Topic.LOCATION || topic == Topic.OFF_TOPIC) && !query.isEmpty()) {
            VenueQuery before = parseQuery(SportKeys.normalize(previous), venues);
            query = new VenueQuery(query.sportKey() != null ? query.sportKey() : before.sportKey(),
                    query.province() != null ? query.province() : before.province(),
                    query.maxPrice() != null ? query.maxPrice() : before.maxPrice(), query.near());
            if (topic == Topic.OFF_TOPIC) topic = Topic.VENUE;
        }
        Double lat = validLat(request.lat()) ? request.lat() : null;
        Double lng = validLng(request.lng()) ? request.lng() : null;
        return new Ctx(topic, query, lat, lng, venues, findVenues(venues, query, lat, lng, 5));
    }

    Topic topicOf(String q, VenueQuery query) {
        if (q.isBlank()) return Topic.GREETING;
        if (any(q, "luat choi", "luat thi dau", "viet vi", "ky thuat", "cach cam vot", "cach choi", "meo choi", "khoi dong", "chan thuong", "bai tap", "tap luyen", "dinh duong")) return Topic.SPORT_KNOWLEDGE;
        if (any(q, "ghep keo", "keo", "thieu nguoi", "tim nguoi choi", "tim dong doi", "ghep doi", "ghep nguoi", "choi cung", "tim ban choi")) return Topic.PICKUP;
        if (any(q, "huy lich", "huy san", "huy dat", "hoan tien", "doi lich", "doi gio", "huy")) return Topic.CANCEL;
        if (any(q, "dat coc", "tien coc", "coc", "chuyen khoan", "vietqr", "viet qr", "qr ngan hang", "giu cho", "so tai khoan")) return Topic.DEPOSIT;
        if (any(q, "co dinh", "hang tuan", "moi tuan", "dinh ky", "lap lai")) return Topic.RECURRING;
        if (any(q, "check in", "checkin", "ma qr", "qr", "den san", "quet ma")) return Topic.CHECKIN;
        if (any(q, "voucher", "ma giam", "diem thuong", "tich diem", "doi diem", "hang thanh vien", "tich luy", "doi qua", "kim cuong", "hang vang", "hang bac")) return Topic.LOYALTY;
        // Naming a sport, a city or a budget means "show me courts", unless it is a how-to or tournament question.
        if ((query.sportKey() != null || query.province() != null || query.maxPrice() != null)
                && !any(q, "giai dau", "giai", "lam sao", "cach", "the nao", "huong dan", "mua", "dung cu", "thue vot")) return Topic.VENUE;
        if (any(q, "gio vang", "re nhat", "gio re", "giam gia", "khuyen mai", "uu dai", "cao diem", "thap diem", "cuoi tuan", "bang gia", "gia theo gio", "gio nao")) return Topic.PRICE;
        if (any(q, "giai dau", "giai", "dang ky doi", "thi dau", "lap doi", "tao doi", "ban to chuc")) return Topic.TOURNAMENT;
        if (any(q, "chu san", "doi tac", "dang san", "cho thue san", "kinh doanh san", "hop tac")) return Topic.PARTNER;
        // Whole phrases only: a bare "mua" would also catch "mùa" (season), "giay" catches "giấy"/"giây".
        if (any(q, "cua hang", "shop", "mua do", "mua hang", "muon mua", "mua vot", "mua giay", "mua bong", "mua ao", "mua dung cu", "dung cu",
                "giay the thao", "giay da bong", "ao dau", "do uong", "nuoc uong", "tai quay", "quay hang", "thue vot", "thue dung cu")) return Topic.SHOP;
        if (any(q, "dat san", "dat lich", "cach dat", "thanh toan", "dang nhap", "tao tai khoan")) return Topic.BOOKING;
        if (query.near() && query.sportKey() == null && query.province() == null) return Topic.LOCATION;
        if (!query.isEmpty() || any(q, "san", "gia san", "gia thue", "thue san")) return Topic.VENUE;
        if (any(q, "xin chao", "chao", "hello", "hi", "alo", "be 2", "ban la ai", "cam on")) return Topic.GREETING;
        if (DOMAIN_WORDS.stream().anyMatch(w -> hasWord(q, w))) return Topic.VENUE;
        return Topic.OFF_TOPIC;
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
            for (String p : venues.stream().map(Venue::getProvinceName).filter(java.util.Objects::nonNull).distinct().toList()) {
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
        boolean near = any(q, "gan toi", "gan day", "gan nhat", "gan minh", "quanh day", "xung quanh", "gan nha", "gan");
        return new VenueQuery(sport, province, maxPrice, near);
    }

    private List<Venue> findVenues(List<Venue> venues, VenueQuery query, Double lat, Double lng, int limit) {
        boolean located = lat != null && lng != null;
        Comparator<Venue> order = located && (query.near() || query.province() == null)
                ? Comparator.comparingDouble(v -> distance(lat, lng, v))
                : Comparator.comparingDouble(Venue::getPricePerHour);
        return venues.stream()
                .filter(v -> query.sportKey() == null || query.sportKey().equals(v.getSportKey()))
                .filter(v -> query.province() == null || query.province().equals(v.getProvinceName()))
                .filter(v -> query.maxPrice() == null || v.getPricePerHour() <= query.maxPrice())
                .sorted(order)
                .limit(limit)
                .toList();
    }

    // ------------------------------------------------------------------ rule-based answers

    String localReply(Ctx ctx) {
        return switch (ctx.topic()) {
            case GREETING -> "Xin chào! Mình là Bé 2 — trợ lý của SportEvent. Hiện có " + ctx.venues().size() + " sân đang nhận đặt ở "
                    + provinceCount(ctx.venues()) + " tỉnh/thành. Bạn có thể hỏi mình:\n"
                    + "• \"Sân cầu lông gần tôi\" hoặc \"sân bóng đá ở Đà Nẵng dưới 300k\"\n"
                    + "• Giờ nào đặt rẻ nhất, chính sách hủy lịch\n"
                    + "• Đổi điểm lấy voucher, đăng ký giải đấu\n"
                    + "• Đặt cọc VietQR, ghép kèo tìm đồng đội";
            case PRICE -> priceReply();
            case LOYALTY -> loyaltyReply();
            case CANCEL -> "Chính sách hủy lịch:\n"
                    + "• Lịch đặt được xác nhận ngay khi đặt thành công.\n"
                    + "• Bạn tự hủy được trước giờ chơi ít nhất " + cancelBeforeHours + " tiếng, hoặc trong " + BookingResponse.GRACE_MINUTES
                    + " phút đầu sau khi đặt nếu lỡ đặt nhầm.\n"
                    + "• Vào Tài khoản → Lịch đặt sân → \"Hủy lịch\" và chọn lý do; chủ sân nhận thông báo ngay.\n"
                    + "• Voucher đã dùng cho lịch bị hủy được hoàn lại. Quá hạn trên, vui lòng gọi trực tiếp cho chủ sân.";
            case RECURRING -> "Đặt lịch cố định hằng tuần: ở trang chi tiết sân, chọn ngày và khung giờ, rồi chọn số tuần lặp lại (tối đa 8 tuần). "
                    + "Hệ thống kiểm tra từng tuần; nếu có tuần đã kín, cả chuỗi chưa được tạo và bạn thấy rõ tuần bị trùng để đổi giờ. "
                    + "Mỗi buổi trong chuỗi có thể hủy riêng; voucher chỉ áp dụng cho buổi đầu.";
            case CHECKIN -> "Check-in khi đến sân:\n"
                    + "• Mở Tài khoản → Lịch đặt sân, bấm vào lịch để hiện mã QR (hoặc đọc mã lịch dạng SE-...).\n"
                    + "• Đưa mã cho quầy; chủ sân quét QR hoặc tìm tên/số điện thoại của bạn và xác nhận.\n"
                    + "• Check-in mở từ " + CheckInService.EARLY_MINUTES + " phút trước giờ chơi đến khi hết giờ. Nếu chưa thanh toán, bạn trả tại quầy luôn.";
            case BOOKING -> "Cách đặt sân trên SportEvent:\n"
                    + "1. Đăng nhập (đăng ký miễn phí bằng email).\n"
                    + "2. Vào Đặt sân, lọc theo môn, tỉnh/thành — trang tự xếp sân gần bạn nếu bạn cho phép vị trí.\n"
                    + "3. Chọn sân → ngày → khung giờ còn trống; giá hiện theo khung giờ đã gồm ưu đãi.\n"
                    + "4. Chọn sân con (hoặc để tự xếp), voucher (nếu có), xác nhận. Lịch được xác nhận ngay, kèm mã QR để check-in tại sân.\n"
                    + "Sân yêu cầu cọc: chuyển cọc VietQR trong " + holdMinutes + " phút để giữ chỗ, chủ sân xác nhận là lịch được chốt.";
            case DEPOSIT -> depositReply();
            case PICKUP -> pickupReply();
            case TOURNAMENT -> tournamentReply();
            case PARTNER -> "Muốn đưa sân lên SportEvent hoặc tổ chức giải: đăng nhập rồi vào mục \"Trở thành đối tác\", chọn Chủ sân hoặc Ban tổ chức, "
                    + "điền tên cơ sở, địa chỉ, số điện thoại và giới thiệu ngắn. Quản trị viên duyệt xong, tài khoản được mở kênh quản lý riêng: "
                    + "đăng sân, ghim vị trí trên bản đồ, đặt giá theo khung giờ, nhận lịch đặt và bán đồ tại quầy.";
            case SHOP -> "Mua đồ trên SportEvent:\n"
                    + "• Cửa hàng (/shop): vợt, giày, phụ kiện — giao tận nhà.\n"
                    + "• Đồ uống, đồ ăn nhẹ và thuê dụng cụ tại sân: gọi kèm khi đặt sân hoặc tại quầy của từng sân.";
            case LOCATION -> ctx.located() ? venueReply(ctx)
                    : "Để tìm sân gần bạn, hãy cho phép trình duyệt truy cập vị trí khi được hỏi (hoặc bấm biểu tượng ổ khóa cạnh địa chỉ trang → Vị trí → Cho phép). "
                    + "Sau đó trang Đặt sân tự xếp sân gần nhất và hiện khoảng cách; bạn hỏi lại mình \"sân gần tôi\" để nhận gợi ý nhé. "
                    + "Hoặc nhắn kèm tỉnh/thành, ví dụ \"sân pickleball ở Cần Thơ\".";
            case VENUE -> venueReply(ctx);
            case SPORT_KNOWLEDGE -> "Câu hỏi về luật chơi, kỹ thuật hay tập luyện cần trợ lý Gemini (chưa bật trên máy chủ này). "
                    + "Bé 2 vẫn giúp được bạn tìm sân, xem giá theo khung giờ, đặt lịch, điểm thưởng và giải đấu — bạn thử hỏi \"sân "
                    + (ctx.query().sportKey() != null ? SPORT_NAMES.getOrDefault(ctx.query().sportKey(), "thể thao") : "cầu lông") + " gần tôi\" nhé.";
            case OFF_TOPIC -> offTopicReply();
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
            return sb.append("\nBạn thử đổi khu vực, mức giá, hoặc mở trang Đặt sân để lọc chi tiết hơn.").toString();
        }
        long total = ctx.venues().stream()
                .filter(v -> query.sportKey() == null || query.sportKey().equals(v.getSportKey()))
                .filter(v -> query.province() == null || query.province().equals(v.getProvinceName()))
                .filter(v -> query.maxPrice() == null || v.getPricePerHour() <= query.maxPrice()).count();
        boolean byDistance = ctx.located() && (query.near() || query.province() == null);
        StringBuilder sb = new StringBuilder("Có " + total + " " + what + ". ")
                .append(byDistance ? "Gần bạn nhất:\n" : "Giá tốt nhất:\n");
        for (Venue v : ctx.matches().subList(0, Math.min(3, ctx.matches().size()))) {
            sb.append("• ").append(v.getName()).append(" (").append(v.getSportName()).append(") — từ ").append(vnd(v.getPricePerHour())).append("/giờ");
            if (ctx.located() && v.getLatitude() != null) sb.append(" — cách ").append(km(distance(ctx.lat(), ctx.lng(), v)));
            sb.append("\n  ").append(v.getAddress()).append("\n  Xem & đặt: /venues/").append(v.getId()).append('\n');
        }
        if (query.near() && !ctx.located()) sb.append("(Bật quyền vị trí để mình xếp theo khoảng cách thật.)\n");
        return sb.append("Giá thực tế đổi theo khung giờ (sáng và trưa ngày thường rẻ hơn).").toString();
    }

    private String priceReply() {
        return "Giá sân thay đổi theo khung giờ (mức gợi ý, mỗi chủ sân có thể chỉnh riêng):\n"
                + "• Giờ vàng sáng 05:00–09:00, thứ 2–6: giảm 20%\n"
                + "• Thấp điểm trưa 09:00–16:00, thứ 2–6: giảm 15%\n"
                + "• Cao điểm tối 17:00–21:00, thứ 2–6: tăng 10%\n"
                + "• Thứ 7 và Chủ nhật: giảm 10% cả ngày\n"
                + "Trang Đặt sân hiện giá đã tính ưu đãi; bật bộ lọc \"Đang giảm giá\" để thấy sân rẻ nhất trong ngày, rồi dùng thêm voucher đổi từ điểm.";
    }

    private String loyaltyReply() {
        StringBuilder sb = new StringBuilder("Chương trình thành viên SportEvent:\n• Lịch đặt hoàn tất được 1 điểm mỗi ")
                .append(vnd(LoyaltyService.POINT_UNIT)).append("; cứ ").append(LoyaltyService.MILESTONE_EVERY)
                .append(" lịch hoàn tất thưởng thêm ").append(LoyaltyService.MILESTONE_BONUS).append(" điểm.\n• Hạng: ");
        sb.append(LoyaltyService.TIERS.stream().map(t -> t.name() + (t.minPoints() > 0 ? " từ " + t.minPoints() + " điểm" : "") + " (x" + (t.multiplier() == Math.floor(t.multiplier()) ? String.valueOf((int) t.multiplier()) : String.valueOf(t.multiplier())) + ")")
                .collect(Collectors.joining(" → ")));
        return sb.append(".\n• Tài khoản mới có voucher chào mừng 30.000đ.\n")
                .append("• Đổi điểm: ").append(LoyaltyService.REWARDS.stream().map(r -> r.pointsCost() + " điểm = " + r.title().toLowerCase(java.util.Locale.ROOT))
                        .collect(Collectors.joining(", "))).append(".\n")
                .append("Xem điểm và đổi quà ở mục \"Ưu đãi & điểm thưởng\"; chọn voucher ở bước xác nhận khi đặt sân.").toString();
    }

    private String depositReply() {
        return "Đặt cọc & chuyển khoản trên SportEvent:\n"
                + "• Sân có ghi \"Cọc x% giữ chỗ\" yêu cầu chuyển cọc bằng VietQR. Sau khi đặt, bạn được giữ chỗ " + holdMinutes
                + " phút: quét mã QR bằng app ngân hàng, giữ nguyên số tiền và nội dung, rồi bấm \"Tôi đã chuyển khoản\".\n"
                + "• Tiền vào thẳng tài khoản của chủ sân; chủ sân kiểm tra rồi xác nhận, lịch chuyển sang \"Đã cọc\". Phần còn lại trả tại sân.\n"
                + "• Quá thời gian giữ chỗ mà chưa chuyển, lịch tự hủy để nhường sân cho người khác.\n"
                + "• Hủy lịch đã cọc đúng hạn: chủ sân hoàn tiền và đánh dấu \"Đã hoàn tiền\" trong lịch của bạn.\n"
                + "• SportEvent không bao giờ hỏi mật khẩu hay mã OTP ngân hàng.";
    }

    private static String pickupReply() {
        return "Ghép kèo tìm đồng đội (mục Ghép kèo, /ghep-keo):\n"
                + "• Đã đặt sân mà thiếu người: vào Lịch đặt sân → \"Tìm người chơi\", ghi số người cần, trình độ, tiền chia mỗi người.\n"
                + "• Muốn chơi cùng: lọc theo môn, khu vực hoặc \"Kèo gần tôi\" → \"Xin vào kèo\". Chủ kèo duyệt thì hai bên thấy số điện thoại để liên hệ.\n"
                + "• Tiền chia sân trả trực tiếp cho chủ kèo; nếu lịch sân bị hủy, kèo tự hủy và mọi người nhận thông báo.";
    }

    private String tournamentReply() {
        List<Tournament> tournaments = openTournaments();
        StringBuilder sb = new StringBuilder("Đăng ký giải đấu: đăng nhập → mục Giải đấu → chọn giải \"Đang mở đăng ký\" → \"Đăng ký ngay\", "
                + "điền tên đội, đội trưởng, số điện thoại, hạng mục. Ban tổ chức duyệt và báo kết quả qua thông báo.");
        if (!tournaments.isEmpty()) {
            sb.append("\nĐang mở đăng ký:");
            tournaments.stream().limit(3).forEach(t -> sb.append("\n• ").append(t.getName()).append(" (").append(t.getSport()).append(")")
                    .append(t.getLocation() != null ? " — " + t.getLocation() : "").append(" — /tournaments/").append(t.getId()));
        } else {
            sb.append("\nHiện chưa có giải nào mở đăng ký, bạn quay lại sau nhé.");
        }
        return sb.toString();
    }

    private static String offTopicReply() {
        return "Xin lỗi, Bé 2 chỉ hỗ trợ các câu hỏi về thể thao và dịch vụ của SportEvent: tìm sân, đặt sân, giá theo khung giờ, hủy lịch, "
                + "check-in, điểm thưởng, giải đấu và cửa hàng. Bạn thử hỏi \"sân bóng đá gần tôi\" hoặc \"giờ nào đặt sân rẻ nhất\" nhé!";
    }

    // ------------------------------------------------------------------ Gemini

    /** Ask Gemini with strict domain rules and the live data; null when Gemini is not configured or fails. */
    private AiReply callGemini(AiConsultationRequest request, String question, Ctx ctx) {
        if (!isGeminiConfigured()) return null;
        String endpoint = geminiApiUrl == null || geminiApiUrl.isBlank()
                ? "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent" : geminiApiUrl.trim();

        StringBuilder p = new StringBuilder();
        p.append("""
                Bạn là "Bé 2", trợ lý của SportEvent — nền tảng đặt sân thể thao và giải đấu phong trào tại Việt Nam.
                QUY TẮC BẮT BUỘC:
                1. Chỉ trả lời về thể thao (luật chơi, kỹ thuật, tập luyện cơ bản) và dịch vụ SportEvent (tìm/đặt sân, giá, đặt cọc VietQR, hủy lịch, check-in, ghép kèo, điểm thưởng, giải đấu, cửa hàng, trở thành đối tác).
                2. Câu hỏi ngoài các chủ đề trên (chính trị, lập trình, bài tập, thời tiết, tin tức, chuyện riêng...): từ chối lịch sự trong 1 câu và gợi ý một câu hỏi phù hợp. Không trả lời nội dung ngoài lề.
                3. Chỉ dùng sân, giá, giải đấu có trong DỮ LIỆU bên dưới. Không bịa tên sân, giá, giờ trống, khuyến mãi hay số điện thoại. Không có dữ liệu thì nói chưa có.
                4. Khi gợi ý sân, ghi tên, giá/giờ, địa chỉ và đường dẫn dạng /venues/{id}.
                5. Tiếng Việt, thân thiện, ngắn gọn (tối đa khoảng 120 từ), dùng gạch đầu dòng khi liệt kê. Không dùng markdown đậm/nghiêng.
                """);
        p.append("\nQUY ĐỊNH NỀN TẢNG:\n")
                .append("- Lịch đặt được xác nhận ngay. Khách tự hủy trước giờ chơi ").append(cancelBeforeHours).append(" tiếng, hoặc trong ")
                .append(BookingResponse.GRACE_MINUTES).append(" phút sau khi đặt; voucher được hoàn.\n")
                .append("- Check-in tại quầy bằng mã QR/mã lịch, mở từ ").append(CheckInService.EARLY_MINUTES).append(" phút trước giờ chơi.\n")
                .append("- ").append(depositReply().replace('\n', ' ')).append('\n')
                .append("- ").append(pickupReply().replace('\n', ' ')).append('\n')
                .append("- Một cơ sở có thể có nhiều sân con; mỗi khung giờ hiện \"Còn x/y sân\", khách chọn sân con hoặc để hệ thống tự xếp.\n")
                .append("- ").append(priceReply().replace('\n', ' ')).append('\n')
                .append("- ").append(loyaltyReply().replace('\n', ' ')).append('\n');

        p.append("\nDỮ LIỆU HIỆN CÓ (").append(ctx.venues().size()).append(" sân đang nhận đặt):\n");
        p.append("- Số sân theo môn: ").append(countBy(ctx.venues(), Venue::getSportName)).append('\n');
        p.append("- Số sân theo tỉnh/thành: ").append(countBy(ctx.venues(), Venue::getProvinceName)).append('\n');
        List<Venue> shown = ctx.matches().isEmpty() && ctx.query().isEmpty() ? ctx.venues().stream().limit(5).toList() : ctx.matches();
        if (!shown.isEmpty()) {
            p.append("- Sân phù hợp với câu hỏi").append(ctx.located() ? " (đã xếp theo khoảng cách tới khách)" : "").append(":\n");
            for (Venue v : shown) {
                p.append("  + id ").append(v.getId()).append(": ").append(v.getName()).append(" | ").append(v.getSportName())
                        .append(" | ").append(vnd(v.getPricePerHour())).append("/giờ | ").append(v.getAddress());
                if (ctx.located() && v.getLatitude() != null) p.append(" | cách ").append(km(distance(ctx.lat(), ctx.lng(), v)));
                p.append('\n');
            }
        } else if (!ctx.query().isEmpty()) {
            p.append("- Không có sân nào khớp yêu cầu của khách.\n");
        }
        if (ctx.query().near() && !ctx.located()) p.append("- Khách chưa chia sẻ vị trí: hướng dẫn bật quyền vị trí trong trình duyệt.\n");
        List<Tournament> tournaments = openTournaments();
        if (!tournaments.isEmpty()) {
            p.append("- Giải đang mở đăng ký:\n");
            tournaments.stream().limit(5).forEach(t -> p.append("  + ").append(t.getName()).append(" (").append(t.getSport()).append(") tại ")
                    .append(t.getLocation()).append(" — /tournaments/").append(t.getId()).append('\n'));
        }

        if (request.history() != null && !request.history().isEmpty()) {
            p.append("\nHỘI THOẠI GẦN ĐÂY:\n");
            request.history().stream().filter(i -> i != null && i.text() != null && !i.text().isBlank())
                    .skip(Math.max(0, request.history().size() - 6))
                    .forEach(i -> p.append("user".equalsIgnoreCase(i.role()) ? "Khách: " : "Bé 2: ").append(clip(i.text().trim(), 400)).append('\n'));
        }
        p.append("\nCÂU HỎI CỦA KHÁCH: ").append(question);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("x-goog-api-key", geminiApiKey.trim());
        GeminiRequest body = new GeminiRequest(List.of(new GeminiRequest.Content(List.of(new GeminiRequest.Part(p.toString())))));
        try {
            ResponseEntity<GeminiResponse> response = restTemplate.postForEntity(endpoint, new HttpEntity<>(body, headers), GeminiResponse.class);
            GeminiResponse res = response.getBody();
            if (res != null && res.candidates() != null && !res.candidates().isEmpty() && res.candidates().get(0).content() != null
                    && res.candidates().get(0).content().parts() != null && !res.candidates().get(0).content().parts().isEmpty()) {
                String answer = res.candidates().get(0).content().parts().get(0).text();
                if (answer != null && !answer.isBlank()) return new AiReply(answer.replace("**", "").trim(), "GEMINI");
            }
        } catch (RestClientException e) {
            log.warn("Gemini API không khả dụng ({}), dùng trợ lý nội bộ.", e.getMessage());
        }
        return null;
    }

    private record AiReply(String answer, String provider) { }

    // ------------------------------------------------------------------ data helpers

    private List<Venue> availableVenues() {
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

    private List<Tournament> openTournaments() {
        try {
            return tournamentRepository.findByStatusIn(List.of(TournamentStatus.OPEN));
        } catch (RuntimeException e) {
            log.warn("Không đọc được danh sách giải cho trợ lý: {}", e.getMessage());
            return List.of();
        }
    }

    private void saveLog(String userEmail, String prompt, String response) {
        try {
            AiLog entry = new AiLog();
            if (userEmail != null && !userEmail.isBlank()) {
                userRepository.findByEmailIgnoreCase(userEmail.trim()).ifPresent(u -> entry.setUserId(u.getId()));
            }
            entry.setPrompt(prompt);
            entry.setResponse(response);
            aiLogRepository.save(entry);
        } catch (Exception e) {
            log.warn("Không thể lưu lịch sử chat AI: {}", e.getMessage());
        }
    }

    private static String lastUserMessage(AiConsultationRequest request) {
        if (request.history() == null) return null;
        List<AiConsultationRequest.ChatHistoryItem> items = new ArrayList<>(request.history());
        for (int i = items.size() - 1; i >= 0; i--) {
            var it = items.get(i);
            if (it != null && "user".equalsIgnoreCase(it.role()) && it.text() != null && !it.text().isBlank()) return it.text();
        }
        return null;
    }

    private static String countBy(List<Venue> venues, java.util.function.Function<Venue, String> key) {
        return venues.stream().map(key).filter(java.util.Objects::nonNull)
                .collect(Collectors.groupingBy(s -> s, Collectors.counting())).entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> e.getKey() + " " + e.getValue()).collect(Collectors.joining(", "));
    }

    private static long provinceCount(List<Venue> venues) {
        return venues.stream().map(Venue::getProvinceName).filter(java.util.Objects::nonNull).distinct().count();
    }

    private static double distance(double lat, double lng, Venue v) {
        if (v.getLatitude() == null || v.getLongitude() == null) return Double.MAX_VALUE;
        double r = Math.PI / 180;
        double h = Math.pow(Math.sin((v.getLatitude() - lat) * r / 2), 2)
                + Math.cos(lat * r) * Math.cos(v.getLatitude() * r) * Math.pow(Math.sin((v.getLongitude() - lng) * r / 2), 2);
        return 12742 * Math.asin(Math.sqrt(h));
    }

    private static String km(double d) {
        return d < 1 ? Math.round(d * 1000) + " m" : String.format(java.util.Locale.ROOT, d < 10 ? "%.1f km" : "%.0f km", d);
    }

    private static String vnd(double amount) {
        return String.format(java.util.Locale.ROOT, "%,d", Math.round(amount)).replace(',', '.') + "đ";
    }

    private static String clip(String s, int max) { return s.length() > max ? s.substring(0, max) + "…" : s; }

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
