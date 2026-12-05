package sportevent083.DANTsportevent083.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import sportevent083.DANTsportevent083.match.repository.MatchRepository;
import sportevent083.DANTsportevent083.news.entity.NewsArticle;
import sportevent083.DANTsportevent083.news.repository.NewsRepository;
import sportevent083.DANTsportevent083.payment.entity.Payment;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.payment.repository.PaymentRepository;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.sport.entity.Sport;
import sportevent083.DANTsportevent083.sport.repository.SportRepository;
import sportevent083.DANTsportevent083.team.entity.Team;
import sportevent083.DANTsportevent083.team.repository.TeamRepository;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentRegistration;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRegistrationRepository;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Component
@ConditionalOnProperty(name = "app.demo.seed", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository userRepository;
    private final SportRepository sportRepository;
    private final VenueRepository venueRepository;
    private final TournamentRepository tournamentRepository;
    private final TournamentRegistrationRepository registrationRepository;
    private final TeamRepository teamRepository;
    private final MatchRepository matchRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final NewsRepository newsRepository;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            UserRepository userRepository,
            SportRepository sportRepository,
            VenueRepository venueRepository,
            TournamentRepository tournamentRepository,
            TournamentRegistrationRepository registrationRepository,
            TeamRepository teamRepository,
            MatchRepository matchRepository,
            ProductRepository productRepository,
            OrderRepository orderRepository,
            NewsRepository newsRepository,
            BookingRepository bookingRepository,
            PaymentRepository paymentRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.sportRepository = sportRepository;
        this.venueRepository = venueRepository;
        this.tournamentRepository = tournamentRepository;
        this.registrationRepository = registrationRepository;
        this.teamRepository = teamRepository;
        this.matchRepository = matchRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.newsRepository = newsRepository;
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        User admin = ensureUser("Quản trị viên Hệ thống", "admin@sportevent.vn", "0901000001", "Admin@123", UserRole.ADMIN);
        User owner = ensureUser("Nguyễn Văn Chủ Sân", "owner@sportevent.vn", "0902000002", "Owner@123", UserRole.OWNER);
        User organizer = ensureUser("Trần Thị Ban Tổ Chức", "organizer@sportevent.vn", "0903000003", "Organizer@123", UserRole.ORGANIZER);
        User customer = ensureUser("Phạm Đình Phùng", "customer@sportevent.vn", "0904000004", "Customer@123", UserRole.CUSTOMER);

        seedSports();
        archiveLegacyDemoVenues(owner.getId());
        seedOfficialVenueReferences(admin.getId());
        if (tournamentRepository.count() == 0) {
            seedTournamentsAndMatches(organizer.getId(), customer.getId());
        }
        if (teamRepository.count() == 0) {
            seedTeams(customer.getId());
        }
        if (productRepository.count() == 0) {
            seedProducts();
        }
        seedOwnerRefreshments(owner.getId());
        if (newsRepository.count() == 0) {
            seedNews();
        }
        if (bookingRepository.count() == 0) {
            seedSampleBooking(customer.getId());
        }
        seedSampleShopOrder(customer.getId());

        log.info("DataSeeder hoàn tất kiểm tra và khởi tạo dữ liệu mẫu SportEvent083.");
    }

    private User ensureUser(String fullName, String email, String phone, String rawPassword, UserRole role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setFullName(fullName);
            u.setEmail(email);
            u.setPhone(phone);
            u.setPasswordHash(passwordEncoder.encode(rawPassword));
            u.setRole(role);
            u.setStatus(UserStatus.ACTIVE);
            return userRepository.save(u);
        });
    }

    private void seedSports() {
        List<String[]> sports = List.of(
                new String[]{"Điền kinh", "Chạy đường piste, tiếp sức, nhảy và ném; gồm nội dung chạy địa hình."},
                new String[]{"Bơi lội", "Bơi và nhảy cầu; các nội dung hồ bơi cần cơ sở chuyên dụng."},
                new String[]{"Thể dục dụng cụ", "Các nội dung thể dục dụng cụ trong nhà."},
                new String[]{"Bóng đá", "Bóng đá 11 người và futsal; cần chọn quy mô sân cụ thể khi đăng sân."},
                new String[]{"Vật", "Vật tự do, vật cổ điển và vật bãi biển."},
                new String[]{"Bắn súng", "Môn bắn súng thể thao; địa điểm sử dụng phải đáp ứng điều kiện chuyên ngành."},
                new String[]{"Bắn cung", "Bắn cung thể thao ngoài trời và trong nhà."},
                new String[]{"Cử tạ", "Môn cử tạ và tập luyện sức mạnh."},
                new String[]{"Judo", "Võ thuật Judo."},
                new String[]{"Taekwondo", "Võ thuật Taekwondo."},
                new String[]{"Boxing", "Quyền Anh."},
                new String[]{"Đấu kiếm", "Đấu kiếm thể thao; cần cơ sở và trang bị chuyên dụng."},
                new String[]{"Cầu lông", "Cầu lông trong nhà."},
                new String[]{"Tennis", "Quần vợt sân cứng hoặc sân đất nện."},
                new String[]{"Đua thuyền", "Canoeing, rowing, thuyền truyền thống và sailing; cần mặt nước phù hợp."},
                new String[]{"Bóng chuyền", "Bóng chuyền trong nhà và bãi biển."},
                new String[]{"Bóng rổ", "Nội dung 5x5 và 3x3."},
                new String[]{"Bóng ném", "Bóng ném trong nhà và bãi biển."},
                new String[]{"Xe đạp", "Xe đạp đường trường và địa hình."},
                new String[]{"Golf", "Golf tại sân đạt điều kiện hoạt động."},
                new String[]{"Triathlon", "Ba môn phối hợp; gồm bơi, đạp xe và chạy."},
                new String[]{"Karate", "Võ thuật Karate."},
                new String[]{"Wushu", "Wushu biểu diễn và đối kháng."},
                new String[]{"Cầu mây", "Cầu mây trong nhà và bãi biển."},
                new String[]{"Kurash", "Võ thuật Kurash."},
                new String[]{"Jujitsu", "Các nội dung Jujitsu."},
                new String[]{"Roller", "Trượt patin thể thao."},
                new String[]{"Esports", "Thể thao điện tử; địa điểm thi đấu cần hạ tầng phù hợp."},
                new String[]{"Pencak Silat", "Võ thuật Pencak Silat."},
                new String[]{"Thể hình", "Thể hình và thể thao thể hình."},
                new String[]{"Muay", "Võ thuật Muay."},
                new String[]{"Bi sắt", "Bi sắt (Petanque)."},
                new String[]{"Kickboxing", "Võ thuật Kickboxing."},
                new String[]{"Bowling", "Bowling tại trung tâm có đường băng chuyên dụng."},
                new String[]{"Cờ vua - Cờ tướng - Cờ vây", "Nhóm môn cờ: cờ vua, cờ tướng và cờ vây."},
                new String[]{"Bi-a / Billiards", "Billiards và Snooker."},
                new String[]{"Khiêu vũ thể thao", "Khiêu vũ thể thao."},
                new String[]{"Aerobic thể thao", "Thể dục aerobic thi đấu."},
                new String[]{"Vovinam", "Võ thuật Vovinam."},
                new String[]{"Lặn", "Lặn thể thao và lặn chân vịt; cần hồ/cơ sở chuyên dụng."},
                new String[]{"Võ cổ truyền", "Các môn võ cổ truyền Việt Nam."},
                new String[]{"Đá cầu", "Đá cầu trong nhà và bãi biển."},
                new String[]{"Đẩy gậy", "Môn thể thao dân tộc đẩy gậy."},
                new String[]{"Kéo co", "Kéo co thể thao."},
                new String[]{"Lân sư rồng", "Múa lân, sư, rồng; nội dung biểu diễn và thi đấu."},
                new String[]{"Pickleball", "Sân pickleball ngoài trời hoặc trong nhà."},
                new String[]{"Bóng bàn", "Bóng bàn trong nhà."},
                new String[]{"MMA", "Võ thuật tổng hợp; cần cơ sở và đội ngũ chuyên môn phù hợp."}
        );
        for (String[] item : sports) {
            if (sportRepository.existsByNameIgnoreCase(item[0])) continue;
            Sport s = new Sport();
            s.setName(item[0]);
            s.setDescription(item[1]);
            sportRepository.save(s);
        }
    }

    private void seedOfficialVenueReferences(Long adminId) {
        addOfficialVenueReference(
                "Nhà thi đấu Phú Thọ",
                "Số 1 Lữ Gia, Phường Phú Thọ, TP. Hồ Chí Minh",
                "Đa môn",
                "Nguồn địa chỉ và hoạt động thi đấu năm 2026: https://dhx.tdtt.gov.vn/Portals/0/files/So%20tay%20tuyen%20truyen_final.pdf. Đây là địa điểm thật, chưa xác nhận hợp tác với SportEvent; giá thuê, lịch trống và tọa độ đặt sân cần đơn vị quản lý xác nhận.",
                adminId);
        addOfficialVenueReference(
                "Nhà thi đấu Rạch Miễu",
                "Số 1 đường Hoa Phượng, Phường Cầu Kiệu, TP. Hồ Chí Minh",
                "Bóng chuyền",
                "Nguồn địa chỉ và lịch thi đấu năm 2026: https://dhx.tdtt.gov.vn/Portals/0/files/So%20tay%20tuyen%20truyen_final.pdf. Đây là địa điểm thật, chưa xác nhận hợp tác với SportEvent; giá thuê, lịch trống và tọa độ đặt sân cần đơn vị quản lý xác nhận.",
                adminId);
        String scheduleSource = "Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.";
        addOfficialVenueReference("Sân Pickleball NSC The Global City", "Đường Đỗ Xuân Hợp, Phường Bình Trưng, TP. Hồ Chí Minh", "Pickleball", scheduleSource, adminId);
        addOfficialVenueReference("Trung tâm Bowling Super Lanez", "Số 446 Hoàng Văn Thụ, Phường Tân Sơn Nhất, TP. Hồ Chí Minh", "Bowling", scheduleSource, adminId);
        addOfficialVenueReference("Nhà thi đấu Hồ Xuân Hương", "Phường Xuân Hòa, TP. Hồ Chí Minh", "Cầu lông", scheduleSource, adminId);
        addOfficialVenueReference("Nhà thi đấu Lãnh Binh Thăng", "Phường Bình Thới, TP. Hồ Chí Minh", "Bóng rổ", scheduleSource, adminId);
        addOfficialVenueReference("Nhà thi đấu Nguyễn Du", "Phường Bến Thành, TP. Hồ Chí Minh", "Billiards & Snooker", scheduleSource, adminId);
        addOfficialVenueReference("Sân vận động Thống Nhất", "Phường Hòa Hưng, TP. Hồ Chí Minh", "Điền kinh", scheduleSource, adminId);
        addOfficialVenueReference("Nhà thi đấu Quân khu 7", "Phường Đức Nhuận, TP. Hồ Chí Minh", "Boxing", scheduleSource, adminId);
    }

    private void addOfficialVenueReference(String name, String address, String sportName, String description, Long adminId) {
        Optional<Venue> existing = venueRepository.findAll().stream()
                .filter(venue -> venue.getName().equalsIgnoreCase(name))
                .findFirst();
        if (existing.isPresent()) {
            Venue venue = existing.get();
            if (venue.getStatus() == VenueStatus.PENDING) {
                venue.setSportName(sportName);
                venue.setSportKey(inferSportKey(sportName));
                venueRepository.save(venue);
            }
            return;
        }

        Venue venue = new Venue();
        venue.setName(name);
        venue.setAddress(address);
        venue.setProvinceName("TP. Hồ Chí Minh");
        venue.setSportName(sportName);
        venue.setSportKey(inferSportKey(sportName));
        venue.setDescription(description);
        venue.setPricePerHour(0.0);
        venue.setLatitude(null);
        venue.setLongitude(null);
        venue.setImageUrl(null);
        venue.setRating(0.0);
        venue.setReviewCount(0);
        venue.setSlots(null);
        venue.setStatus(VenueStatus.PENDING);
        venue.setOwnerId(adminId);
        venueRepository.save(venue);
    }

    private String inferSportKey(String sportName) {
        String normalized = Normalizer.normalize(sportName == null ? "" : sportName, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        if (normalized.equals("da mon")) return "multi-sport";
        if (normalized.contains("cau long")) return "badminton";
        if (normalized.contains("pickleball")) return "pickleball";
        if (normalized.contains("tennis")) return "tennis";
        if (normalized.contains("bong ro")) return "basketball";
        if (normalized.contains("bong chuyen")) return "volleyball";
        if (normalized.contains("boi")) return "swimming";
        if (normalized.contains("bi a") || normalized.contains("billiard")) return "billiards";
        if (normalized.contains("bong da") || normalized.contains("futsal")) return "football";
        return normalized.replace(' ', '-');
    }

    private void archiveLegacyDemoVenues(Long ownerId) {
        List<String> legacyNames = List.of(
                "Sân Cầu Lông Kỳ Hòa Q10", "Sân Bóng Đá SkySport Thảo Điền",
                "Cụm Sân Pickleball Arena Thủ Đức", "Sân Pickleball G.S77 Khuất Duy Tiến",
                "Cụm Sân Bóng Đá Cỏ Nhân Tạo Mỹ Đình", "Sân Cầu Lông Quân Khu 5 Đà Nẵng",
                "Hồ Bơi Bến Ninh Kiều Cần Thơ", "CLB Tennis & Bóng Rổ Phú Nhuận",
                "Sân Bóng Chuyền Nhà Thi Đấu Tân Bình", "CLB Billiards Royal Hà Đông");
        for (Venue venue : venueRepository.findByOwnerId(ownerId)) {
            if (venue.isActive() && legacyNames.contains(venue.getName())) {
                venue.setActive(false);
                venueRepository.save(venue);
            }
        }
    }

    private void seedTournamentsAndMatches(Long organizerId, Long customerId) {
        Tournament t1 = new Tournament();
        t1.setName("Giải Bóng Đá Phong Trào SportEvent Cup 2026");
        t1.setSport("Bóng đá");
        t1.setLocation("Sân Bóng Đá SkySport Thảo Điền, TP. Hồ Chí Minh");
        t1.setFee(1500000.0);
        t1.setCategories("Sân 7 người, Futsal 5 người");
        t1.setDescription("Giải đấu giao lưu bóng đá phong trào quy tụ 16 đội bóng mạnh khu vực phía Nam tranh tài.");
        t1.setRules("Áp dụng luật bóng đá 7 người VFF. Mỗi đội đăng ký tối đa 14 cầu thủ.");
        t1.setPrizes("Giải Nhất: 15.000.000đ + Cúp; Giải Nhì: 7.000.000đ; Giải Ba: 3.000.000đ.");
        t1.setImageUrl("https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=80");
        t1.setOrganizerId(organizerId);
        t1.setStartDate(LocalDate.now().plusDays(14));
        t1.setEndDate(LocalDate.now().plusDays(21));
        t1.setMaxTeams(16);
        t1.setStatus(TournamentStatus.OPEN);
        t1 = tournamentRepository.save(t1);

        Tournament t2 = new Tournament();
        t2.setName("Giải Cầu Lông Mở Rộng Kỳ Hòa Open 2026");
        t2.setSport("Cầu lông");
        t2.setLocation("Sân Cầu Lông Kỳ Hòa Q10, TP. Hồ Chí Minh");
        t2.setFee(450000.0);
        t2.setCategories("Đôi Nam, Đôi Nữ, Đôi Nam Nữ");
        t2.setDescription("Sân chơi phong trào dành cho các tay vợt bán chuyên và CLB cầu lông tại TP.HCM.");
        t2.setRules("Thi đấu 3 set chạm 21 điểm theo luật BWF hiện hành.");
        t2.setPrizes("Tổng giải thưởng hiện kim và quà tặng trị giá 25.000.000đ.");
        t2.setImageUrl("https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=80");
        t2.setOrganizerId(organizerId);
        t2.setStartDate(LocalDate.now().plusDays(20));
        t2.setEndDate(LocalDate.now().plusDays(23));
        t2.setMaxTeams(32);
        t2.setStatus(TournamentStatus.OPEN);
        tournamentRepository.save(t2);

        Tournament t3 = new Tournament();
        t3.setName("Vietnam Pickleball Community Masters");
        t3.setSport("Pickleball");
        t3.setLocation("Cụm Sân Pickleball Arena Thủ Đức, TP. Hồ Chí Minh");
        t3.setFee(600000.0);
        t3.setCategories("Đôi trình độ 3.5, Đôi Open");
        t3.setDescription("Giải đấu Pickleball cộng đồng với hệ thống tính điểm chuẩn quốc tế.");
        t3.setRules("Thi đấu vòng tròn tính điểm bảng chọn 2 đội đứng đầu vào bán kết.");
        t3.setPrizes("Huy chương, vợt thi đấu cao cấp và tiền thưởng 12.000.000đ.");
        t3.setImageUrl("https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=80");
        t3.setOrganizerId(organizerId);
        t3.setStartDate(LocalDate.now().plusDays(1));
        t3.setEndDate(LocalDate.now().plusDays(5));
        t3.setMaxTeams(24);
        t3.setStatus(TournamentStatus.ONGOING);
        tournamentRepository.save(t3);

        Tournament t4 = new Tournament();
        t4.setName("Giải Bóng Đá Sinh Viên Hà Nội Mùa Xuân");
        t4.setSport("Bóng đá");
        t4.setLocation("Cụm Sân Mỹ Đình, Hà Nội");
        t4.setFee(1000000.0);
        t4.setCategories("Sân 7 người Sinh viên");
        t4.setDescription("Giải đấu giao hữu sinh viên các trường đại học tại Hà Nội (đang chờ Admin duyệt).");
        t4.setOrganizerId(organizerId);
        t4.setStartDate(LocalDate.now().plusDays(30));
        t4.setEndDate(LocalDate.now().plusDays(37));
        t4.setMaxTeams(12);
        t4.setStatus(TournamentStatus.PENDING);
        tournamentRepository.save(t4);

        // Đăng ký mẫu cho t1
        saveRegistration(t1.getId(), customerId, "TOUR-100001", "FC Phố Núi", "Phạm Đình Phùng", "0904000004", "Sân 7 người", "APPROVED");
        saveRegistration(t1.getId(), organizerId, "TOUR-100002", "FC Sông Lam", "Nguyễn Minh Quân", "0905111222", "Sân 7 người", "APPROVED");
        saveRegistration(t1.getId(), organizerId, "TOUR-100003", "FC Thảo Điền United", "Lê Hoàng Nam", "0906333444", "Sân 7 người", "APPROVED");

        // Lịch thi đấu & kết quả mẫu cho t1
        MatchEntity m1 = new MatchEntity();
        m1.setTournamentId(t1.getId());
        m1.setRoundName("Bảng A - Lượt 1");
        m1.setTeam1Name("FC Phố Núi");
        m1.setTeam2Name("FC Sông Lam");
        m1.setTeam1Score(3);
        m1.setTeam2Score(1);
        m1.setMatchTime(LocalDateTime.now().minusDays(1));
        m1.setLocation("Sân số 1 - SkySport Thảo Điền");
        m1.setStatus("COMPLETED");
        matchRepository.save(m1);

        MatchEntity m2 = new MatchEntity();
        m2.setTournamentId(t1.getId());
        m2.setRoundName("Bảng A - Lượt 2");
        m2.setTeam1Name("FC Sông Lam");
        m2.setTeam2Name("FC Thảo Điền United");
        m2.setMatchTime(LocalDateTime.now().plusDays(15));
        m2.setLocation("Sân số 2 - SkySport Thảo Điền");
        m2.setStatus("SCHEDULED");
        matchRepository.save(m2);
    }

    private void saveRegistration(Long tournamentId, Long userId, String code, String teamName, String captain, String phone, String category, String status) {
        TournamentRegistration reg = new TournamentRegistration();
        reg.setRegCode(code);
        reg.setTournamentId(tournamentId);
        reg.setUserId(userId);
        reg.setTeamName(teamName);
        reg.setCaptainName(captain);
        reg.setPhone(phone);
        reg.setCategory(category);
        reg.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        reg.setPaymentStatus(PaymentStatus.SUCCESS);
        reg.setFee(1500000.0);
        reg.setStatus(status);
        registrationRepository.save(reg);
    }

    private void seedTeams(Long customerId) {
        Team team = new Team();
        team.setName("FC Phố Núi");
        team.setSport("Bóng đá");
        team.setCaptainName("Phạm Đình Phùng");
        team.setPhone("0904000004");
        team.setMemberCount(12);
        team.setDescription("Đội bóng phong trào sinh hoạt hàng tuần tại khu vực Thủ Đức & Quận 10.");
        team.setCaptainId(customerId);
        teamRepository.save(team);
    }

    private void seedProducts() {
        saveProduct("Vợt Cầu Lông Yonex Astrox 77 Pro", "Cầu lông", "Yonex",
                "Vợt tấn công uy lực, trợ lực tốt, trọng lượng 4U G5 chính hãng.", 3450000.0, 20,
                "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=700&q=80");

        saveProduct("Vợt Pickleball Joola Ben Johns Hyperion", "Pickleball", "Joola",
                "Mặt sợi carbon nhám tạo xoáy vượt trội, lõi polymer 16mm.", 4200000.0, 15,
                "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=700&q=80");

        saveProduct("Giày Bóng Đá Cỏ Nhân Tạo Mizuno Morelia", "Bóng đá", "Mizuno",
                "Da tổng hợp siêu mềm, đinh TF bám sân cỏ nhân tạo 5-7 người.", 1850000.0, 35,
                "https://images.unsplash.com/photo-1511886929837-354d827aae26?auto=format&fit=crop&w=700&q=80");

        saveProduct("Bóng Đá Động Lực FIFA Quality Pro Số 5", "Bóng đá", "Động Lực",
                "Bóng thi đấu chính thức các giải phong trào toàn quốc, giữ hơi chuẩn.", 890000.0, 50,
                "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?auto=format&fit=crop&w=700&q=80");

        saveProduct("Bộ Quần Áo Thi Đấu SportEvent DryFit", "Trang phục", "SportEvent",
                "Chất liệu vải mè thái thoáng khí, thấm hút mồ hôi nhanh.", 280000.0, 100,
                "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=80");

        saveProduct("Túi Đựng Vợt & Giày Thể Thao 2 Ngăn", "Phụ kiện", "Victor",
                "Chống thấm nước nhẹ, có ngăn đựng giày riêng biệt.", 650000.0, 40,
                "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=80");
    }

    private void seedOwnerRefreshments(Long ownerId) {
        Venue venue = venueRepository.findByOwnerId(ownerId).stream()
                .filter(v -> v.getStatus() == VenueStatus.APPROVED)
                .filter(Venue::isActive)
                .findFirst()
                .orElse(null);
        if (venue == null) return;

        addOwnerProduct("Nước suối tại sân", "Nước uống", "Quầy sân", "Nước suối 500ml, ướp lạnh.", 10000.0, 40,
                "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=700&q=80", ownerId, venue.getId());
        addOwnerProduct("Nước điện giải", "Nước uống", "Quầy sân", "Bù nước nhanh sau buổi tập.", 18000.0, 24,
                "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=700&q=80", ownerId, venue.getId());
        addOwnerProduct("Bánh mì sandwich", "Đồ ăn", "Quầy sân", "Bữa nhẹ tiện lợi trước hoặc sau trận.", 30000.0, 16,
                "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=700&q=80", ownerId, venue.getId());
        addOwnerProduct("Chuối nạp năng lượng", "Đồ ăn", "Quầy sân", "Phần 2 quả, phù hợp dùng sau khi chơi thể thao.", 12000.0, 30,
                "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=700&q=80", ownerId, venue.getId());
    }

    private void addOwnerProduct(String name, String category, String brand, String description, double price, int stock,
                                 String imageUrl, Long ownerId, Long venueId) {
        if (productRepository.existsByNameIgnoreCase(name)) return;
        Product product = new Product();
        product.setName(name);
        product.setCategory(category);
        product.setBrand(brand);
        product.setDescription(description);
        product.setPrice(price);
        product.setStockQuantity(stock);
        product.setImageUrl(imageUrl);
        product.setOwnerId(ownerId);
        product.setVenueId(venueId);
        product.setFulfillmentType(FulfillmentType.ON_SITE);
        productRepository.save(product);
    }

    private void seedSampleShopOrder(Long customerId) {
        String orderCode = "ORD-DEMO-DRINK01";
        if (orderRepository.existsByOrderCode(orderCode)) return;
        Product drink = productRepository.findByNameIgnoreCase("Nước suối tại sân").orElse(null);
        if (drink == null || drink.getStockQuantity() < 2) return;
        drink.setStockQuantity(drink.getStockQuantity() - 2);
        productRepository.save(drink);

        Order order = new Order();
        order.setOrderCode(orderCode);
        order.setUserId(customerId);
        order.setProductId(drink.getId());
        order.setFulfillmentType(FulfillmentType.ON_SITE);
        order.setVenueId(drink.getVenueId());
        order.setVenueName(venueRepository.findById(drink.getVenueId()).map(Venue::getName).orElse("SportEvent"));
        order.setProductName(drink.getName());
        order.setQuantity(2);
        order.setUnitPrice(drink.getPrice());
        order.setTotalAmount(drink.getPrice() * 2);
        order.setStatus(OrderStatus.PENDING);
        order.setShippingAddress("Nhận tại quầy sân - " + venueRepository.findById(drink.getVenueId()).map(Venue::getName).orElse("SportEvent"));
        order.setPhone("0904000004");
        orderRepository.save(order);
    }

    private void saveProduct(String name, String category, String brand, String desc, double price, int stock, String img) {
        Product p = new Product();
        p.setName(name);
        p.setCategory(category);
        p.setBrand(brand);
        p.setDescription(desc);
        p.setPrice(price);
        p.setStockQuantity(stock);
        p.setImageUrl(img);
        p.setFulfillmentType(FulfillmentType.DELIVERY);
        productRepository.save(p);
    }

    private void seedNews() {
        saveNews("Khai mạc Giải Bóng Đá Phong Trào SportEvent Cup 2026", "TOURNAMENT",
                "Giải đấu quy tụ 16 đội bóng phong trào xuất sắc tranh tài với tổng giải thưởng lên đến 25 triệu đồng.",
                "Ban Tổ Chức SportEvent chính thức khởi động mùa giải phong trào 2026 với thể thức thi đấu chuyên nghiệp, cập nhật lịch thi đấu và bảng xếp hạng trực tuyến theo thời gian thực.",
                "Ban Tổ Chức SportEvent", LocalDate.now().minusDays(2),
                "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=80");

        saveNews("5 Bí Quyết Tăng Thể Lực & Bộ Pháp Cho Người Chơi Cầu Lông", "TIPS",
                "Khám phá các bài tập di chuyển 6 góc sân và điều phối nhịp thở giúp làm chủ trận đấu cầu lông.",
                "Cầu lông đòi hỏi sự linh hoạt cổ chân và sức bền tim mạch. Duy trì nhảy dây 15 phút mỗi ngày kết hợp bài tập bước lướt chéo sân sẽ giúp bạn cải thiện tốc độ đáng kể.",
                "HLV Thể Lực", LocalDate.now().minusDays(4),
                "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=80");

        saveNews("Xu Hướng Pickleball Đang Bùng Nổ Tại Các Đô Thị Việt Nam", "COMMUNITY",
                "Bộ môn kết hợp giữa tennis, cầu lông và bóng bàn thu hút hàng ngàn người chơi mới mỗi tháng.",
                "Với luật chơi dễ tiếp cận và chi phí sân bãi hợp lý, Pickleball trở thành lựa chọn hàng đầu của các CLB doanh nghiệp và gia đình vào dịp cuối tuần.",
                "Cộng đồng SportEvent", LocalDate.now().minusDays(6),
                "https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=80");

        saveNews("Hướng Dẫn Sử Dụng Định Vị GPS & Đặt Sân Nhanh Trong 30 Giây", "COMMUNITY",
                "Tìm kiếm sân thể thao gần bạn nhất theo tọa độ thực tế và chỉ đường trực tiếp qua Google Maps.",
                "Chỉ cần nhấn nút Định vị GPS trên trang chủ SportEvent, hệ thống tự động xác định tỉnh/thành, tính khoảng cách tới từng cơ sở và hiển thị khung giờ còn trống theo ngày.",
                "Đội ngũ Kỹ thuật", LocalDate.now().minusDays(8),
                "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=900&q=80");
    }

    private void saveNews(String title, String category, String summary, String content, String author, LocalDate date, String image) {
        NewsArticle n = new NewsArticle();
        n.setTitle(title);
        n.setCategory(category);
        n.setSummary(summary);
        n.setContent(content);
        n.setAuthor(author);
        n.setPublishedDate(date);
        n.setImageUrl(image);
        newsRepository.save(n);
    }

    private void seedSampleBooking(Long customerId) {
        List<Venue> approved = venueRepository.findByStatus(VenueStatus.APPROVED).stream()
                .filter(Venue::isActive)
                .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .filter(v -> v.getSlots() != null && !v.getSlots().isBlank())
                .toList();
        if (approved.isEmpty()) return;
        Venue venue = approved.get(0);

        Booking booking = new Booking();
        booking.setBookingCode("SE-DEMO0001");
        booking.setUserId(customerId);
        booking.setVenueId(venue.getId());
        booking.setBookingDate(LocalDate.now().plusDays(1));
        booking.setStartTime(LocalTime.of(17, 0));
        booking.setEndTime(LocalTime.of(18, 30));
        booking.setTimeSlot("17:00 - 18:30");
        booking.setCustomerName("Phạm Đình Phùng");
        booking.setCustomerPhone("0904000004");
        booking.setCustomerEmail("customer@sportevent.vn");
        booking.setNote("Đặt sân giao lưu cuối ngày");
        booking.setTotalPrice(Math.round(1.5 * venue.getPricePerHour()) * 1.0);
        booking.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        booking.setPaymentStatus(PaymentStatus.SUCCESS);
        booking.setStatus(BookingStatus.CONFIRMED);
        Booking savedBooking = bookingRepository.save(booking);

        Payment p = new Payment();
        p.setUserId(customerId);
        p.setBookingId(savedBooking.getId());
        p.setAmount(savedBooking.getTotalPrice());
        p.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        p.setStatus(PaymentStatus.SUCCESS);
        p.setTransactionCode("TXN-DEMO0001");
        paymentRepository.save(p);
    }
}
