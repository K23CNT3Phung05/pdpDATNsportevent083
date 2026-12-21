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
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.promotion.service.PricingService;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.sport.SportKeys;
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
    private final PricingService pricingService;
    private final LoyaltyService loyaltyService;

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
            PasswordEncoder passwordEncoder,
            PricingService pricingService,
            LoyaltyService loyaltyService) {
        this.pricingService = pricingService;
        this.loyaltyService = loyaltyService;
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
        // A second, independent court owner: each owner sees and runs only their own courts.
        User northOwner = ensureUser("Hoàng Minh Đức", "owner2@sportevent.vn", "0907000007", "Owner@123", UserRole.OWNER);

        seedSports();
        archiveLegacyDemoVenues(owner.getId());
        seedOfficialVenueReferences(admin.getId());
        seedDemoVenues(owner.getId(), northOwner.getId());
        // Real courts taken from OpenStreetMap, run by their own partner owner account.
        User mapPartner = ensureUser("Đối tác Sân Liên Kết", "doitac@sportevent.vn", "0908000008", "Owner@123", UserRole.OWNER);
        seedRealMapVenues(mapPartner.getId());
        seedVenueFacts();
        seedCourts();
        if (tournamentRepository.count() == 0) {
            seedTournamentsAndMatches(organizer.getId(), customer.getId());
        }
        if (teamRepository.count() == 0) {
            seedTeams(customer.getId());
        }
        if (productRepository.count() == 0) {
            seedProducts();
        }
        seedSportCatalog();
        seedOwnerRefreshments(owner.getId());
        if (newsRepository.count() == 0) {
            seedNews();
        }
        if (bookingRepository.count() == 0) {
            seedSampleBooking(customer.getId());
        }
        seedSampleShopOrder(customer.getId());
        // Time-slot and weekend pricing for every bookable venue, and a loyalty history for the demo customer.
        venueRepository.findAll().stream()
                .filter(v -> v.isActive() && v.getStatus() == VenueStatus.APPROVED && v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .forEach(v -> pricingService.seedDefaults(v.getId()));
        loyaltyService.seedDemo(customer.getId());
        seedRoleRequests();
        if (bookingRepository.count() <= 1) {
            seedOwnerBookings(owner.getId(), customer);
        }
        if (pickupGameRepository.count() == 0) {
            seedPickupGames(owner.getId(), customer);
        }

        log.info("DataSeeder hoàn tất kiểm tra và khởi tạo dữ liệu mẫu SportEvent083.");
    }

    /** Court type, surface, amenities and a cancellation policy for listed courts that have none yet. */
    private void seedVenueFacts() {
        // Must agree with the real rule: customers cancel themselves up to 3 hours before start, full refund.
        String[] policies = {
                "Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.",
                "Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.",
                "Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.",
        };
        // Older demo data carried policies that contradicted that rule; replace only those exact sample texts.
        java.util.Map<String, String> outdated = java.util.Map.of(
                "Hủy miễn phí trước giờ đá 24 tiếng. Hủy sát giờ vui lòng báo chủ sân.", policies[0],
                "Hủy miễn phí trước giờ chơi 24 tiếng. Hủy sát giờ vui lòng báo chủ sân.", policies[0],
                "Hủy trước 12 tiếng được đổi lịch miễn phí; sau đó không hoàn tiền cọc.", policies[1],
                "Lịch cố định hủy trước 3 ngày; lịch lẻ hủy trước 6 tiếng.", policies[2]);
        for (Venue v : venueRepository.findAll()) {
            String fixed = v.getCancellationPolicy() == null ? null : outdated.get(v.getCancellationPolicy().trim());
            if (fixed != null) {
                v.setCancellationPolicy(fixed);
                venueRepository.save(v);
            }
        }
        int i = 0;
        for (Venue v : venueRepository.findAll()) {
            if (!v.isActive() || v.getStatus() != VenueStatus.APPROVED || v.getAmenities() != null) continue;
            String sport = String.valueOf(v.getSportName()).toLowerCase(java.util.Locale.ROOT);
            String court;
            String surface;
            String amenities;
            if (sport.contains("bóng đá") || sport.contains("futsal")) {
                court = sport.contains("futsal") ? "Sân 5 người trong nhà" : (i % 2 == 0 ? "Sân 7 người" : "Sân 5 người");
                surface = sport.contains("futsal") ? "Sàn gỗ" : "Cỏ nhân tạo";
                amenities = "Bãi giữ xe,Đèn LED,Phòng thay đồ,Nhà tắm,Căng tin" + (i % 3 == 0 ? ",Trọng tài" : ",Wifi");
            } else if (sport.contains("cầu lông")) {
                court = "Sân đôi trong nhà"; surface = "Thảm PU";
                amenities = "Bãi giữ xe,Điều hòa,Cho thuê dụng cụ,Phòng thay đồ,Wifi";
            } else if (sport.contains("tennis") || sport.contains("pickleball")) {
                court = i % 2 == 0 ? "Sân ngoài trời" : "Sân trong nhà"; surface = "Sàn acrylic";
                amenities = "Bãi giữ xe,Đèn LED,Cho thuê dụng cụ,Ghế khán giả,Căng tin";
            } else if (sport.contains("bóng rổ")) {
                court = "Sân tiêu chuẩn 3x3 / 5x5"; surface = "Sàn gỗ";
                amenities = "Bãi giữ xe,Mái che,Đèn LED,Ghế khán giả,Wifi";
            } else {
                court = "Sân tiêu chuẩn"; surface = null;
                amenities = "Bãi giữ xe,Đèn LED,Phòng thay đồ";
            }
            v.setCourtType(court);
            v.setSurface(surface);
            v.setAmenities(amenities);
            v.setCancellationPolicy(policies[i % policies.length]);
            venueRepository.save(v);
            i++;
        }
    }

    /**
     * Real sports centres usually rent several courts of the same kind. Venues without a court list get a typical
     * number for their sport (badminton halls 4–6 courts, football clusters 2–3 pitches...), fixed by the venue id.
     */
    private void seedCourts() {
        for (Venue v : venueRepository.findAll()) {
            if (v.getCourtNames() != null) continue;
            String key = String.valueOf(v.getSportKey());
            long n = v.getId() == null ? 0 : v.getId();
            int count;
            String prefix = "Sân ";
            boolean letters = false;
            switch (key) {
                case "badminton" -> count = 4 + (int) (n % 3);
                case "pickleball" -> count = 3 + (int) (n % 2);
                case "tennis" -> count = 2 + (int) (n % 2);
                case "football" -> { count = 2 + (int) (n % 2); letters = true; }
                case "basketball", "volleyball" -> count = 1 + (int) (n % 2);
                case "swimming" -> { count = 1; prefix = "Hồ "; }
                case "billiards" -> { count = 6 + (int) (n % 3); prefix = "Bàn "; }
                default -> count = 1 + (int) (n % 2);
            }
            java.util.List<String> names = new java.util.ArrayList<>();
            for (int i = 0; i < count; i++) names.add(prefix + (letters ? String.valueOf((char) ('A' + i)) : String.valueOf(i + 1)));
            v.setCourtNames(String.join(",", names));
            venueRepository.save(v);
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.user.repository.RoleRequestRepository roleRequestRepository;

    /** Two waiting partner requests so the admin review screen has something to show in the demo. */
    private void seedRoleRequests() {
        if (roleRequestRepository.count() > 0) return;
        User a = ensureUser("Lê Minh Khoa", "khoa.partner@sportevent.vn", "0905000005", "Customer@123", UserRole.CUSTOMER);
        User b = ensureUser("Võ Thu Hà", "ha.partner@sportevent.vn", "0906000006", "Customer@123", UserRole.CUSTOMER);
        roleRequestRepository.save(roleRequest(a.getId(), UserRole.OWNER, "Sân bóng Khoa Phát",
                "215 Lê Văn Việt, Thủ Đức, TP. Hồ Chí Minh", a.getPhone(),
                "Tôi có cụm 3 sân cỏ nhân tạo 7 người, muốn đưa lên SportEvent để nhận đặt sân online và chạy khuyến mãi giờ vắng."));
        roleRequestRepository.save(roleRequest(b.getId(), UserRole.ORGANIZER, "CLB Cầu lông Sống Khỏe",
                "Nhà thi đấu Phú Thọ, Quận 11, TP. Hồ Chí Minh", b.getPhone(),
                "CLB tổ chức giải phong trào mỗi quý (~32 đội), cần công cụ nhận đăng ký, thu lệ phí và xếp lịch thi đấu."));
    }

    private sportevent083.DANTsportevent083.user.entity.RoleRequest roleRequest(Long userId, UserRole role, String org,
            String address, String phone, String reason) {
        var r = new sportevent083.DANTsportevent083.user.entity.RoleRequest();
        r.setUserId(userId);
        r.setRequestedRole(role);
        r.setOrganizationName(org);
        r.setOrganizationAddress(address);
        r.setContactPhone(phone);
        r.setReason(reason);
        return r;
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

    /**
     * The sports people actually book in Vietnam today (most popular first). Older demo catalogues
     * listed all 48 National Games sports; anything outside this list is removed when no venue,
     * tournament or team still uses it.
     */
    private static final List<String[]> POPULAR_SPORTS = List.of(
            new String[]{"Bóng đá", "football", "Sân 5, 7 và 11 người, cỏ nhân tạo hoặc futsal trong nhà."},
            new String[]{"Pickleball", "pickleball", "Môn thể thao đang bùng nổ, dễ chơi cho mọi lứa tuổi."},
            new String[]{"Cầu lông", "badminton", "Sân thảm trong nhà, phù hợp chơi đơn và đôi."},
            new String[]{"Tennis", "tennis", "Sân cứng hoặc đất nện, có đèn chơi buổi tối."},
            new String[]{"Bóng chuyền", "volleyball", "Bóng chuyền trong nhà và bãi biển."},
            new String[]{"Bóng rổ", "basketball", "Sân 5x5 và 3x3 trong nhà hoặc ngoài trời."},
            new String[]{"Bóng bàn", "table-tennis", "Bàn tiêu chuẩn thi đấu, thuê theo giờ."},
            new String[]{"Bơi lội", "swimming", "Hồ bơi bốn mùa, vé lượt hoặc theo giờ."},
            new String[]{"Bi-a", "billiards", "Bàn pool và carom, mở cửa đến khuya."},
            new String[]{"Golf", "golf", "Sân tập golf và sân mini cho người mới."},
            new String[]{"Chạy bộ", "running", "Giải chạy cộng đồng, chạy địa hình và marathon."}
    );

    private void seedSports() {
        List<String> keep = POPULAR_SPORTS.stream().map(s -> s[0]).toList();
        for (int i = 0; i < POPULAR_SPORTS.size(); i++) {
            String[] item = POPULAR_SPORTS.get(i);
            Sport s = sportRepository.findAll().stream()
                    .filter(existing -> existing.getName().equalsIgnoreCase(item[0]))
                    .findFirst().orElseGet(Sport::new);
            s.setName(item[0]);
            s.setSlug(item[1]);
            s.setDescription(item[2]);
            s.setSortOrder(i + 1);
            sportRepository.save(s);
        }
        // Remove legacy sports nobody uses any more (sports are referenced by name, not by foreign key).
        sportRepository.findAll().stream()
                .filter(s -> keep.stream().noneMatch(k -> k.equalsIgnoreCase(s.getName())))
                .filter(s -> !sportInUse(s.getName()))
                .forEach(sportRepository::delete);
    }

    private boolean sportInUse(String sportName) {
        return venueRepository.findAll().stream().anyMatch(v -> v.isActive() && sportName.equalsIgnoreCase(v.getSportName()))
                || tournamentRepository.findAll().stream().anyMatch(t -> sportName.equalsIgnoreCase(t.getSport()))
                || teamRepository.findAll().stream().anyMatch(t -> sportName.equalsIgnoreCase(t.getSport()));
    }

    /**
     * Fictional, clearly labelled demo venues so the demo has bookable courts across popular sports.
     * Courts in TP. Hồ Chí Minh belong to the first demo owner; Hà Nội and Đà Nẵng courts to the second.
     */
    private void seedDemoVenues(Long southOwnerId, Long northOwnerId) {
        seedDemoVenueSet(southOwnerId, northOwnerId);
        // Databases seeded before the second owner existed: hand the northern demo courts over once.
        for (Venue venue : venueRepository.findByOwnerId(southOwnerId)) {
            boolean demo = venue.getDescription() != null && venue.getDescription().contains("dữ liệu minh họa");
            if (demo && venue.isActive() && !"TP. Hồ Chí Minh".equals(venue.getProvinceName())) {
                venue.setOwnerId(northOwnerId);
                venueRepository.save(venue);
            }
        }
    }

    private void seedDemoVenueSet(Long southOwnerId, Long northOwnerId) {
        Long ownerId = southOwnerId;
        String note = " Đây là dữ liệu minh họa cho bản demo SportEvent, không phải cơ sở kinh doanh có thật.";
        String football = "06:00 - 07:30,07:30 - 09:00,15:00 - 16:30,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30,21:30 - 23:00";
        String court = Venue.DEFAULT_SLOTS;
        String allDay = "06:00 - 07:00,07:00 - 08:00,08:00 - 09:00,09:00 - 10:00,16:00 - 17:00,17:00 - 18:30,18:30 - 20:00,20:00 - 21:30";
        String night = "09:00 - 11:00,14:00 - 16:00,17:00 - 18:30,19:00 - 21:00,21:00 - 23:00";
        String img = "https://images.unsplash.com/photo-%s?auto=format&fit=crop&w=1000&q=80";

        demoVenue(ownerId, "Green Field Thảo Điền", "Bóng đá", "TP. Hồ Chí Minh", "12 Quốc Hương, Thảo Điền, Thủ Đức, TP. Hồ Chí Minh",
                10.8045, 106.7330, 450000, football, "Phổ biến", String.format(img, "1574629810360-7efbbe195018"),
                "Cụm 4 sân cỏ nhân tạo 5-7 người, có đèn LED, phòng thay đồ và bãi giữ xe." + note);
        demoVenue(ownerId, "Sunrise Pickleball Quận 7", "Pickleball", "TP. Hồ Chí Minh", "88 Nguyễn Thị Thập, Tân Phú, Quận 7, TP. Hồ Chí Minh",
                10.7374, 106.7238, 220000, court, "Hot", String.format(img, "1554068865-24cecd4e34b8"),
                "6 sân pickleball mái che, cho thuê vợt và bóng, có huấn luyện viên cuối tuần." + note);
        demoVenue(ownerId, "Shuttle House Tân Bình", "Cầu lông", "TP. Hồ Chí Minh", "45 Cộng Hòa, Phường 4, Tân Bình, TP. Hồ Chí Minh",
                10.7998, 106.6578, 120000, court, "Giá tốt", String.format(img, "1626224583764-f87db24ac4ea"),
                "8 sân thảm tiêu chuẩn thi đấu, trần cao, ánh sáng chống chói." + note);
        demoVenue(ownerId, "Riverside Tennis Bình Thạnh", "Tennis", "TP. Hồ Chí Minh", "210 Bình Quới, Phường 28, Bình Thạnh, TP. Hồ Chí Minh",
                10.8234, 106.7320, 300000, court, null, null,
                "3 sân cứng ven sông, có đèn đêm và dịch vụ nhặt bóng." + note);
        demoVenue(ownerId, "Hoops Center Phú Nhuận", "Bóng rổ", "TP. Hồ Chí Minh", "19 Hoàng Văn Thụ, Phường 9, Phú Nhuận, TP. Hồ Chí Minh",
                10.7990, 106.6800, 250000, court, null, null,
                "Sân bóng rổ trong nhà sàn gỗ, thuê nguyên sân hoặc nửa sân 3x3." + note);
        ownerId = northOwnerId;
        demoVenue(ownerId, "Spin Club Đống Đa", "Bóng bàn", "Hà Nội", "56 Tây Sơn, Quang Trung, Đống Đa, Hà Nội",
                21.0120, 105.8240, 60000, allDay, "Giá tốt", null,
                "12 bàn bóng bàn tiêu chuẩn, có máy bắn bóng tập luyện." + note);
        demoVenue(ownerId, "Mỹ Đình Star Arena", "Bóng đá", "Hà Nội", "8 Lê Đức Thọ, Mỹ Đình 2, Nam Từ Liêm, Hà Nội",
                21.0310, 105.7697, 600000, football, "Phổ biến", null,
                "Sân 7 người cỏ nhân tạo thế hệ mới, có khán đài nhỏ và livestream trận đấu." + note);
        demoVenue(ownerId, "Lakeside Pickleball Tây Hồ", "Pickleball", "Hà Nội", "102 Lạc Long Quân, Bưởi, Tây Hồ, Hà Nội",
                21.0560, 105.8100, 250000, court, "Mới", null,
                "4 sân ngoài trời view hồ, có quầy nước và khu nghỉ." + note);
        demoVenue(ownerId, "Blue Lagoon Cầu Giấy", "Bơi lội", "Hà Nội", "25 Trần Thái Tông, Dịch Vọng, Cầu Giấy, Hà Nội",
                21.0336, 105.7913, 80000, allDay, null, null,
                "Bể bơi bốn mùa nước ấm 25m, có lớp học bơi cho trẻ em." + note);
        demoVenue(ownerId, "Cue Master Hai Bà Trưng", "Bi-a", "Hà Nội", "77 Bạch Mai, Hai Bà Trưng, Hà Nội",
                21.0040, 105.8510, 70000, night, null, null,
                "20 bàn pool và carom, không gian máy lạnh, mở cửa đến 23h." + note);
        demoVenue(ownerId, "Beach Point Volleyball Đà Nẵng", "Bóng chuyền", "Đà Nẵng", "Bãi biển Mỹ Khê, Phước Mỹ, Sơn Trà, Đà Nẵng",
                16.0610, 108.2470, 200000, allDay, "Mới", null,
                "2 sân bóng chuyền bãi biển cát mịn, cho thuê bóng và lưới." + note);
        demoVenue(ownerId, "Smash Hub Hải Châu", "Cầu lông", "Đà Nẵng", "150 Nguyễn Văn Linh, Nam Dương, Hải Châu, Đà Nẵng",
                16.0600, 108.2130, 100000, court, null, null,
                "6 sân cầu lông có máy lạnh, cho thuê vợt theo giờ." + note);
        demoVenue(ownerId, "Long Biên Golf Range", "Golf", "Hà Nội", "Đường Long Biên 1, Ngọc Lâm, Long Biên, Hà Nội",
                21.0478, 105.8785, 350000, allDay, null, null,
                "Sân tập 40 ô phát bóng, khu putting và lớp golf cho người mới." + note);
    }

    /**
     * Courts that exist on OpenStreetMap (name, address and coordinates are real; price and slots are demo values):
     * at most four per sport around the centre of TP. Hồ Chí Minh, Hà Nội and Đà Nẵng, and up to five near the centre of
     * each other province that has named courts on the map. Source: classpath seed/real-venues.json.
     */
    private void seedRealMapVenues(Long ownerId) {
        List<java.util.Map<String, Object>> rows;
        try (java.io.InputStream in = new org.springframework.core.io.ClassPathResource("seed/real-venues.json").getInputStream()) {
            rows = new com.fasterxml.jackson.databind.ObjectMapper().readValue(in,
                    new com.fasterxml.jackson.core.type.TypeReference<List<java.util.Map<String, Object>>>() { });
        } catch (java.io.IOException e) {
            log.warn("Không đọc được seed/real-venues.json: {}", e.getMessage());
            return;
        }
        java.util.Set<String> existing = new java.util.HashSet<>();
        venueRepository.findAll().forEach(v -> existing.add(v.getName().toLowerCase(Locale.ROOT)));
        for (java.util.Map<String, Object> row : rows) {
            String name = (String) row.get("name");
            if (!existing.add(name.toLowerCase(Locale.ROOT))) continue;
            Venue venue = new Venue();
            venue.setName(name);
            venue.setAddress((String) row.get("address"));
            venue.setProvinceName((String) row.get("province"));
            venue.setSportName((String) row.get("sportName"));
            venue.setSportKey(SportKeys.of((String) row.get("sportName")));
            venue.setDescription((String) row.get("description"));
            venue.setPricePerHour(((Number) row.get("pricePerHour")).doubleValue());
            venue.setLatitude(((Number) row.get("latitude")).doubleValue());
            venue.setLongitude(((Number) row.get("longitude")).doubleValue());
            venue.setSlots((String) row.get("timeSlots"));
            venue.setCourtType((String) row.get("courtType"));
            venue.setSurface((String) row.get("surface"));
            venue.setAmenities((String) row.get("amenities"));
            venue.setCancellationPolicy((String) row.get("cancellationPolicy"));
            venue.setRating(0.0);
            venue.setReviewCount(0);
            venue.setStatus(VenueStatus.APPROVED);
            venue.setOwnerId(ownerId);
            venueRepository.save(venue);
        }
    }

    private void demoVenue(Long ownerId, String name, String sportName, String province, String address, double lat, double lng,
                           double price, String slots, String badge, String imageUrl, String description) {
        boolean exists = venueRepository.findAll().stream().anyMatch(v -> v.getName().equalsIgnoreCase(name));
        if (exists) return;
        Venue venue = new Venue();
        venue.setName(name);
        venue.setAddress(address);
        venue.setProvinceName(province);
        venue.setSportName(sportName);
        venue.setSportKey(SportKeys.of(sportName));
        venue.setDescription(description);
        venue.setPricePerHour(price);
        venue.setLatitude(lat);
        venue.setLongitude(lng);
        venue.setImageUrl(imageUrl);
        venue.setBadge(badge);
        venue.setSlots(slots);
        venue.setRating(0.0);
        venue.setReviewCount(0);
        venue.setStatus(VenueStatus.APPROVED);
        venue.setOwnerId(ownerId);
        venueRepository.save(venue);
    }
    private void seedOfficialVenueReferences(Long adminId) {

        addOfficialVenueReference(
                "Nhà thi đấu Rạch Miễu",
                "Số 1 đường Hoa Phượng, Phường Cầu Kiệu, TP. Hồ Chí Minh",
                "Bóng chuyền",
                "Nguồn địa chỉ và lịch thi đấu năm 2026: https://dhx.tdtt.gov.vn/Portals/0/files/So%20tay%20tuyen%20truyen_final.pdf. Đây là địa điểm thật, chưa xác nhận hợp tác với SportEvent; giá thuê, lịch trống và tọa độ đặt sân cần đơn vị quản lý xác nhận.",
                adminId, 10.79618, 106.68723);
        String scheduleSource = "Nguồn: phụ lục lịch và địa điểm Đại hội Thể thao toàn quốc 2026 của Cục Thể dục Thể thao Việt Nam (https://tdtt.gov.vn/LinkClick.aspx?fileticket=pY16Wodr3jo%3D&portalid=0). Địa điểm thi đấu thật, không đồng nghĩa có dịch vụ cho thuê; cần chủ cơ sở xác nhận hợp tác, giá, giờ và tọa độ trước khi mở đặt trên SportEvent.";
        // Coordinates from OpenStreetMap (Nguyễn Du: the Bến Thành stretch of Nguyễn Du street, approximate).
        addOfficialVenueReference("Sân Pickleball NSC The Global City", "Đường Đỗ Xuân Hợp, Phường Bình Trưng, TP. Hồ Chí Minh", "Pickleball", scheduleSource, adminId, 10.80152, 106.77861);
        addOfficialVenueReference("Nhà thi đấu Hồ Xuân Hương", "Phường Xuân Hòa, TP. Hồ Chí Minh", "Cầu lông", scheduleSource, adminId, 10.777507, 106.687588);
        addOfficialVenueReference("Nhà thi đấu Lãnh Binh Thăng", "Phường Bình Thới, TP. Hồ Chí Minh", "Bóng rổ", scheduleSource, adminId, 10.76369, 106.64867);
        addOfficialVenueReference("Nhà thi đấu Nguyễn Du", "Phường Bến Thành, TP. Hồ Chí Minh", "Bi-a", scheduleSource, adminId, 10.7728, 106.6934);
    }

    private void addOfficialVenueReference(String name, String address, String sportName, String description, Long adminId,
                                           double lat, double lng) {
        Optional<Venue> existing = venueRepository.findAll().stream()
                .filter(venue -> venue.getName().equalsIgnoreCase(name))
                .findFirst();
        if (existing.isPresent()) {
            Venue venue = existing.get();
            if (venue.getStatus() == VenueStatus.PENDING) {
                venue.setSportName(sportName);
                venue.setSportKey(SportKeys.of(sportName));
                if (venue.getLatitude() == null || venue.getLongitude() == null) {
                    venue.setLatitude(lat);
                    venue.setLongitude(lng);
                }
                venueRepository.save(venue);
            }
            return;
        }

        Venue venue = new Venue();
        venue.setName(name);
        venue.setAddress(address);
        venue.setProvinceName("TP. Hồ Chí Minh");
        venue.setSportName(sportName);
        venue.setSportKey(SportKeys.of(sportName));
        venue.setDescription(description);
        venue.setPricePerHour(0.0);
        venue.setLatitude(lat);
        venue.setLongitude(lng);
        venue.setImageUrl(null);
        venue.setRating(0.0);
        venue.setReviewCount(0);
        venue.setSlots(null);
        venue.setStatus(VenueStatus.PENDING);
        venue.setOwnerId(adminId);
        venueRepository.save(venue);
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
        // Already under way, so its organizer can enter scores and close it with a podium.
        t3.setStartDate(LocalDate.now().minusDays(1));
        t3.setEndDate(LocalDate.now().plusDays(4));
        t3.setMaxTeams(24);
        t3.setStatus(TournamentStatus.ONGOING);
        tournamentRepository.save(t3);

        Tournament t4 = new Tournament();
        t4.setName("Giải Bóng Đá Sinh Viên Hà Nội Mùa Xuân");
        t4.setSport("Bóng đá");
        t4.setLocation("Cụm Sân Mỹ Đình, Hà Nội");
        t4.setFee(1000000.0);
        t4.setCategories("Sân 7 người Sinh viên");
        t4.setDescription("Giải đấu giao hữu sinh viên các trường đại học tại Hà Nội, mỗi đội 7 người thi đấu + 5 dự bị.");
        t4.setRules("Đội hình tối đa 12 sinh viên có thẻ sinh viên còn hạn. Thi đấu loại trực tiếp sau vòng bảng.");
        t4.setPrizes("Cúp vô địch, 8.000.000đ tiền thưởng và bộ quần áo thi đấu cho đội nhất.");
        t4.setImageUrl("https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=900&q=80");
        t4.setOrganizerId(organizerId);
        t4.setStartDate(LocalDate.now().plusDays(30));
        t4.setEndDate(LocalDate.now().plusDays(37));
        t4.setMaxTeams(12);
        t4.setStatus(TournamentStatus.OPEN);
        tournamentRepository.save(t4);

        // A finished event with its podium published, as shown on the public tournament page.
        Tournament t5 = new Tournament();
        t5.setName("Giải Futsal Thu Đông SportEvent 2026");
        t5.setSport("Futsal");
        t5.setLocation("Nhà thi đấu Phú Thọ, TP. Hồ Chí Minh");
        t5.setFee(800000.0);
        t5.setCategories("Futsal 5 người");
        t5.setDescription("Giải futsal phong trào 8 đội, thi đấu vòng tròn 2 bảng rồi loại trực tiếp.");
        t5.setRules("Luật futsal FIFA, mỗi hiệp 20 phút, mỗi đội tối đa 12 cầu thủ.");
        t5.setPrizes("Vô địch: 8.000.000đ + Cúp; Á quân: 4.000.000đ; Hạng ba: 2.000.000đ.");
        t5.setImageUrl("https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=900&q=80");
        t5.setOrganizerId(organizerId);
        t5.setStartDate(LocalDate.now().minusDays(40));
        t5.setEndDate(LocalDate.now().minusDays(33));
        t5.setMaxTeams(8);
        t5.setStatus(TournamentStatus.COMPLETED);
        t5.setChampion("FC Thảo Điền United");
        t5.setRunnerUp("FC Sông Lam");
        t5.setThirdPlace("FC Bình Thạnh Xanh");
        t5.setTopScorer("Lê Hoàng Nam (FC Thảo Điền United) · 9 bàn");
        t5.setBestPlayer("Nguyễn Minh Quân (FC Sông Lam)");
        t5.setAwardNote("Cảm ơn 8 đội bóng và hơn 600 khán giả đã đồng hành. Hẹn gặp lại ở mùa giải 2027!");
        tournamentRepository.save(t5);

        // Đăng ký mẫu cho t1
        double fee1 = t1.getFee() != null ? t1.getFee() : 0.0;
        saveRegistration(t1.getId(), customerId, "TOUR-100001", "FC Phố Núi", "Phạm Đình Phùng", "0904000004", "Sân 7 người", "APPROVED", fee1, true, 12);
        saveRegistration(t1.getId(), organizerId, "TOUR-100002", "FC Sông Lam", "Nguyễn Minh Quân", "0905111222", "Sân 7 người", "APPROVED", fee1, true, 10);
        saveRegistration(t1.getId(), organizerId, "TOUR-100003", "FC Thảo Điền United", "Lê Hoàng Nam", "0906333444", "Sân 7 người", "APPROVED", fee1, true, 14);
        saveRegistration(t1.getId(), organizerId, "TOUR-100004", "FC Bình Thạnh Xanh", "Đỗ Quốc Huy", "0907555666", "Sân 7 người", "APPROVED", fee1, false, 11);
        saveRegistration(t1.getId(), organizerId, "TOUR-100005", "FC Gò Vấp Stars", "Trịnh Văn Long", "0908777888", "Sân 7 người", "PENDING", fee1, false, 9);
        saveRegistration(t1.getId(), organizerId, "TOUR-100006", "FC Tân Phú 1990", "Huỳnh Gia Bảo", "0909111333", "Sân 7 người", "PENDING", fee1, false, 13);
        double fee2 = t2.getFee() != null ? t2.getFee() : 0.0;
        saveRegistration(t2.getId(), organizerId, "TOUR-200001", "Minh Anh / Thu Trang", "Nguyễn Minh Anh", "0912000111", "Đôi Nam Nữ", "APPROVED", fee2, true, 2);
        saveRegistration(t2.getId(), organizerId, "TOUR-200002", "Hoàng Phúc / Đức Tài", "Lê Hoàng Phúc", "0912000222", "Đôi Nam", "APPROVED", fee2, false, 2);
        saveRegistration(t2.getId(), organizerId, "TOUR-200003", "Ngọc Hân / Bảo Vy", "Phan Ngọc Hân", "0912000333", "Đôi Nữ", "PENDING", fee2, false, 2);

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

    private void saveRegistration(Long tournamentId, Long userId, String code, String teamName, String captain, String phone,
                                  String category, String status, double fee, boolean paid, int members) {
        TournamentRegistration reg = new TournamentRegistration();
        reg.setRegCode(code);
        reg.setTournamentId(tournamentId);
        reg.setUserId(userId);
        reg.setTeamName(teamName);
        reg.setCaptainName(captain);
        reg.setPhone(phone);
        reg.setCategory(category);
        reg.setPaymentMethod(paid ? PaymentMethod.BANK_TRANSFER : PaymentMethod.CASH);
        reg.setPaymentStatus(paid ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        reg.setPaidAt(paid ? LocalDateTime.now().minusDays(2) : null);
        reg.setFee(fee);
        reg.setMemberCount(members);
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
        addOwnerProduct("Nước điện giải vị chanh muối", "Nước uống", "Quầy sân", "Chai 500ml, bù muối khoáng khi ra nhiều mồ hôi.", 15000.0, 40, img("photo-1622483767028-3f66f32aef97"), ownerId, venue.getId());
        addOwnerProduct("Nước điện giải vị cam", "Nước uống", "Quầy sân", "Chai 500ml, bù nước nhanh cho trận dài.", 18000.0, 30, img("photo-1600271886742-f049cd451bba"), ownerId, venue.getId());
        addOwnerProduct("Bình nước 1,5L cho cả đội", "Nước uống", "Quầy sân", "Bình nước suối lớn, kèm cốc giấy.", 20000.0, 20, img("photo-1548839140-29a749e1cf4d"), ownerId, venue.getId());
        addOwnerProduct("Mì trứng xúc xích", "Đồ ăn", "Quầy sân", "Mì nước nấu tại quầy với trứng và xúc xích.", 35000.0, 20, img("photo-1569718212165-3a8278d5f624"), ownerId, venue.getId());
        addOwnerProduct("Cơm gà nướng", "Đồ ăn", "Quầy sân", "Ức gà nướng, cơm trắng, rau; nhiều đạm, hợp ăn sau buổi đá.", 50000.0, 12, img("photo-1532550907401-a500c9a57435"), ownerId, venue.getId());
        addOwnerProduct("Đĩa trái cây", "Đồ ăn", "Quầy sân", "Trái cây theo mùa cắt sẵn, phần cho 2 người.", 35000.0, 12, img("photo-1619566636858-adf3ef46400b"), ownerId, venue.getId());
        addOwnerProduct("Tất bóng đá chống trơn", "Bóng đá", "Quầy sân", "Tất cổ cao, đế có hạt cao su chống trượt trong giày.", 50000.0, 30, img("photo-1606925797300-0b35e9d1794e"), ownerId, venue.getId());
        addOwnerProduct("Băng keo thể thao quấn cổ chân", "Bóng đá", "Quầy sân", "Cuộn 3,8 cm × 10 m, cố định cổ chân trước trận.", 40000.0, 30, img("photo-1574629810360-7efbbe195018"), ownerId, venue.getId());
    }

    private static String img(String photoId) {
        return "https://images.unsplash.com/" + photoId + "?auto=format&fit=crop&w=700&q=80";
    }

    /** Gear and accessories for every sport on SportEvent. Added by name, so running again adds only what is missing. */
    private void seedSportCatalog() {
        addCatalogProduct("Ống cầu lông lông vũ 12 quả", "Cầu lông", "Thành Công", "Cầu lông vũ tốc độ 77, bay ổn định, dùng cho sân trong nhà.", 260000.0, 60, img("photo-1521537634581-0dced2fee2ef"));
        addCatalogProduct("Quấn cán vợt cầu lông (3 cái)", "Cầu lông", "Yonex", "Quấn cán mỏng, thấm mồ hôi, chống trơn tay.", 90000.0, 80, img("photo-1521537634581-0dced2fee2ef"));
        addCatalogProduct("Cuộn dây cước cầu lông 10 m", "Cầu lông", "Yonex", "Dây cước 0,66 mm bền, trợ lực tốt, đủ căng một vợt.", 150000.0, 50, img("photo-1521537634581-0dced2fee2ef"));
        addCatalogProduct("Vợt tennis người mới 100 inch²", "Tennis", "Wilson", "Mặt vợt rộng dễ trúng bóng, nặng khoảng 280 g, đã căng dây.", 1650000.0, 15, img("photo-1617883861744-13b534e3b928"));
        addCatalogProduct("Hộp bóng tennis 4 quả", "Tennis", "Wilson", "Bóng có áp lực, nảy đều trên sân cứng.", 180000.0, 50, img("photo-1595435934249-5df7ed86e1c0"));
        addCatalogProduct("Quấn cán vợt tennis (3 cái)", "Tennis", "Wilson", "Quấn cán thấm mồ hôi, cầm vợt chắc tay.", 120000.0, 50, img("photo-1617883861744-13b534e3b928"));
        addCatalogProduct("Vợt pickleball composite người mới", "Pickleball", "Joola", "Mặt composite, nặng khoảng 230 g, dễ kiểm soát bóng.", 750000.0, 25, img("photo-1599474924187-334a4ae5bd3c"));
        addCatalogProduct("Bộ 4 bóng pickleball ngoài trời", "Pickleball", "Joola", "Bóng 40 lỗ cứng, bền khi chơi sân ngoài trời.", 220000.0, 40, img("photo-1599474924187-334a4ae5bd3c"));
        addCatalogProduct("Bóng đá futsal số 4", "Bóng đá", "Động Lực", "Bóng ít nảy cho sân futsal trong nhà.", 420000.0, 30, img("photo-1551958219-acbc608c6377"));
        addCatalogProduct("Găng tay thủ môn có đệm ngón", "Bóng đá", "Động Lực", "Mút bắt bóng dày, quai dán cổ tay.", 320000.0, 25, img("photo-1574629810360-7efbbe195018"));
        addCatalogProduct("Bọc ống đồng bóng đá (đôi)", "Bóng đá", "Động Lực", "Bảo vệ ống chân khi va chạm, kèm tất giữ.", 120000.0, 50, img("photo-1606925797300-0b35e9d1794e"));
        addCatalogProduct("Bóng rổ da tổng hợp số 7", "Bóng rổ", "Molten", "Bám tay tốt, dùng được sân trong nhà và ngoài trời.", 650000.0, 20, img("photo-1519861531473-9200262188bf"));
        addCatalogProduct("Bơm bóng tay kèm 2 kim", "Bóng rổ", "Molten", "Bơm hai chiều cho bóng rổ, bóng đá, bóng chuyền.", 90000.0, 60, img("photo-1546519638-68e109498ffc"));
        addCatalogProduct("Bóng chuyền thi đấu size 5", "Bóng chuyền", "Mikasa", "Da PU mềm, đỡ đau tay khi đệm bóng.", 590000.0, 20, img("photo-1592656094267-764a45160876"));
        addCatalogProduct("Băng bảo vệ gối bóng chuyền (đôi)", "Bóng chuyền", "Mikasa", "Đệm mút dày, bảo vệ gối khi đỡ bóng ngã người.", 180000.0, 40, img("photo-1612872087720-bb876e2e67d1"));
        addCatalogProduct("Bộ vợt bóng bàn 2 cây kèm 3 bóng", "Bóng bàn", "Double Fish", "Cốt vợt ALL, mặt gai úp, hợp người mới tập.", 350000.0, 25, img("photo-1611251135345-18c56206b863"));
        addCatalogProduct("Hộp bóng bàn 40+ 3 sao (6 quả)", "Bóng bàn", "Double Fish", "Bóng thi đấu đường kính 40 mm.", 120000.0, 40, img("photo-1609710228159-0fa9bd7c0827"));
        addCatalogProduct("Kính bơi chống mờ", "Bơi lội", "Speedo", "Kính ôm mặt, chống mờ và tia UV.", 220000.0, 30, img("photo-1530549387789-4c1017266635"));
        addCatalogProduct("Mũ bơi silicon", "Bơi lội", "Speedo", "Giữ tóc gọn, bảo vệ tóc khỏi nước clo.", 120000.0, 30, img("photo-1600965962361-9035dbfd1c50"));
        addCatalogProduct("Găng tay bi-a 3 ngón", "Bi-a", "Peri", "Giúp cơ trượt đều trên tay cầu.", 70000.0, 40, img("photo-1575553939928-d03b21323afe"));
        addCatalogProduct("Hộp phấn bi-a 12 viên", "Bi-a", "Peri", "Tán đầu cơ trước mỗi lượt để không trượt cơ.", 60000.0, 40, img("photo-1575553939928-d03b21323afe"));
        addCatalogProduct("Hộp 12 bóng golf tập luyện", "Golf", "Titleist", "Bóng 2 lớp, bền, dùng cho sân tập.", 450000.0, 20, img("photo-1587174486073-ae5e5cff23aa"));
        addCatalogProduct("Găng tay golf da tổng hợp", "Golf", "Titleist", "Găng tay trái, bám gậy, thoáng khí.", 250000.0, 25, img("photo-1535131749006-b7f58c99034b"));
        addCatalogProduct("Giày chạy bộ đế êm", "Chạy bộ", "Nike", "Đệm gót êm, lưới thoáng khí, hợp chạy hằng ngày.", 1890000.0, 20, img("photo-1542291026-7eec264c27ff"));
        addCatalogProduct("Mũ lưỡi trai chạy bộ thoáng khí", "Chạy bộ", "Nike", "Vải nhanh khô, quai chỉnh được.", 250000.0, 40, img("photo-1588850561407-ed78c282e89b"));
        addCatalogProduct("Bình nước giữ nhiệt thể thao 750ml", "Phụ kiện", "Lock&Lock", "Inox 2 lớp, giữ lạnh 12 giờ, nắp chống tràn.", 190000.0, 60, img("photo-1602143407151-7111542de6e8"));
    }

    private void addCatalogProduct(String name, String category, String brand, String desc, double price, int stock, String imageUrl) {
        if (productRepository.existsByNameIgnoreCase(name)) return;
        saveProduct(name, category, brand, desc, price, stock, imageUrl);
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

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.promotion.service.PricingService pricingQuotes;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.venue.repository.VenueReviewRepository venueReviewRepository;

    /**
     * A realistic week for the demo owner: today's games, requests waiting for approval, unpaid confirmed
     * bookings, a weekly recurring series, voucher discounts, finished games and a cancellation.
     */
    private void seedOwnerBookings(Long ownerId, User customer) {
        List<Venue> mine = venueRepository.findByOwnerId(ownerId).stream()
                .filter(Venue::isActive)
                .filter(v -> v.getStatus() == VenueStatus.APPROVED)
                .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .filter(v -> v.getSlots() != null && v.getSlots().split(",").length >= 6)
                .limit(4)
                .toList();
        if (mine.size() < 4) return;
        User lan = ensureUser("Nguyễn Thị Lan", "lan.player@sportevent.vn", "0911000011", "Customer@123", UserRole.CUSTOMER);
        User tuan = ensureUser("Trần Minh Tuấn", "tuan.player@sportevent.vn", "0912000012", "Customer@123", UserRole.CUSTOMER);
        User quang = ensureUser("Lê Văn Quang", "quang.player@sportevent.vn", "0913000013", "Customer@123", UserRole.CUSTOMER);

        // {venue index, slot index, day offset, status, paid?, customer, voucher discount, note / cancel reason}
        Object[][] rows = {
                {0, 0, 0, BookingStatus.COMPLETED, true, tuan, 0, null},
                {0, 4, 0, BookingStatus.CONFIRMED, false, quang, 0, "Đội 10 người, cần mượn thêm áo bib"},
                {1, 5, 0, BookingStatus.CONFIRMED, false, lan, 0, null},
                {2, 4, 0, BookingStatus.CONFIRMED, true, customer, 20000, null},
                {0, 1, 1, BookingStatus.CONFIRMED, false, lan, 0, "Đặt cho nhóm công ty"},
                {3, 5, 1, BookingStatus.CONFIRMED, false, tuan, 0, null},
                {2, 2, 1, BookingStatus.CONFIRMED, true, quang, 0, null},
                {0, 5, 2, BookingStatus.CONFIRMED, false, customer, 0, null},
                {1, 0, -1, BookingStatus.COMPLETED, true, customer, 50000, null},
                {3, 4, -2, BookingStatus.COMPLETED, true, lan, 0, null},
                {2, 5, -3, BookingStatus.CANCELLED, false, tuan, 0, "Khách hủy: Thời tiết xấu"},
                {0, 3, -4, BookingStatus.COMPLETED, true, quang, 0, null},
        };
        int n = 1;
        List<Booking> finished = new java.util.ArrayList<>();
        for (Object[] r : rows) {
            Venue v = mine.get((int) r[0]);
            Booking b = saveOwnerBooking(v, (int) r[1], LocalDate.now().plusDays((int) r[2]), (BookingStatus) r[3], (boolean) r[4],
                    (User) r[5], (int) r[6], (String) r[7], String.format("SE-OWN%04d", n++), null);
            if (b.getStatus() == BookingStatus.COMPLETED) finished.add(b);
        }
        // A booking at the court's current or next slot today, so counter check-in can be demonstrated at any hour.
        Venue counter = mine.get(0);
        String[] counterSlots = counter.getSlots().split(",");
        LocalTime nowTime = LocalTime.now();
        for (int i = 0; i < counterSlots.length; i++) {
            LocalTime end = LocalTime.parse(counterSlots[i].split("-")[1].trim());
            final int idx = i;
            boolean taken = java.util.Arrays.stream(rows).anyMatch(r -> (int) r[0] == 0 && (int) r[1] == idx && (int) r[2] == 0);
            if (end.isAfter(nowTime) && !taken) {
                saveOwnerBooking(counter, i, LocalDate.now(), BookingStatus.CONFIRMED, false, customer, 0,
                        "Khách sẽ đưa mã QR để check-in tại quầy", String.format("SE-OWN%04d", n++), null);
                break;
            }
        }
        // Reviews for finished games; the last one is spam an admin should hide.
        String[][] reviews = {
                {"5", "Sân cỏ mới, đèn sáng, chủ sân hỗ trợ nhiệt tình. Sẽ quay lại!"},
                {"4", "Giờ vàng buổi sáng giá rất mềm, chỉ tiếc bãi xe hơi chật."},
                {"5", "Mặt sân đẹp, nước uống tại quầy giá hợp lý."},
                {"1", "Sân tệ!!! Liên hệ Zalo 0999.888.777 để đặt sân giá rẻ hơn, không cần qua app."},
        };
        for (int i = 0; i < Math.min(finished.size(), reviews.length); i++) {
            Booking b = finished.get(i);
            sportevent083.DANTsportevent083.venue.entity.VenueReview rv = new sportevent083.DANTsportevent083.venue.entity.VenueReview();
            rv.setUserId(b.getUserId());
            rv.setVenueId(b.getVenueId());
            rv.setBookingId(b.getId());
            rv.setRating(Integer.parseInt(reviews[i][0]));
            rv.setComment(reviews[i][1]);
            if (i == 0) {
                rv.setOwnerReply("Cảm ơn bạn đã ủng hộ! Hẹn gặp lại đội bạn cuối tuần này.");
                rv.setOwnerRepliedAt(java.time.LocalDateTime.now().minusHours(20));
            } else if (i == 1) {
                rv.setOwnerReply("Sân đã thuê thêm bãi xe bên cạnh từ tháng này, mời bạn quay lại trải nghiệm nhé.");
                rv.setOwnerRepliedAt(java.time.LocalDateTime.now().minusHours(6));
            }
            venueReviewRepository.save(rv);
        }
        seedPartnerOps(mine, customer, lan, quang);
        // Weekly recurring series: same court and slot for three weeks.
        for (int w = 0; w < 3; w++) {
            saveOwnerBooking(mine.get(1), 3, LocalDate.now().plusDays(1 + 7L * w), BookingStatus.CONFIRMED, w == 0,
                    tuan, 0, "Lịch cố định hằng tuần", String.format("SE-OWN%04d", n++), "LCD-DEMO01");
        }
        // Finished, paid games over the past 17 months, growing month by month, so the owner's
        // monthly and yearly revenue charts have a believable history.
        java.util.Random rnd = new java.util.Random(83);
        User[] regulars = {customer, lan, tuan, quang};
        java.util.Set<String> taken = new java.util.HashSet<>();
        LocalDate thisMonth = LocalDate.now().withDayOfMonth(1);
        for (int back = 17; back >= 1; back--) {
            LocalDate month = thisMonth.minusMonths(back);
            int games = 3 + (17 - back) + rnd.nextInt(3);
            for (int g = 0; g < games; g++) {
                Venue v = mine.get(rnd.nextInt(mine.size()));
                LocalDate day = month.plusDays(rnd.nextInt(month.lengthOfMonth()));
                int slot = rnd.nextInt(v.getSlots().split(",").length);
                if (!taken.add(v.getId() + "|" + day + "|" + slot)) continue;
                saveOwnerBooking(v, slot, day, BookingStatus.COMPLETED, true, regulars[rnd.nextInt(regulars.length)],
                        0, null, String.format("SE-H%05d", n++), null);
            }
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.pickup.repository.PickupGameRepository pickupGameRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.pickup.service.PickupService pickupService;

    /**
     * A few open pickup games (one at a court, two by area only) so the "Ghép kèo" page is not empty in the demo.
     * Created through PickupService so they pass the same checks as games opened in the app.
     */
    private void seedPickupGames(Long ownerId, User customer) {
        try {
            User lan = ensureUser("Nguyễn Thị Lan", "lan.player@sportevent.vn", "0911000011", "Customer@123", UserRole.CUSTOMER);
            User tuan = ensureUser("Trần Minh Tuấn", "tuan.player@sportevent.vn", "0912000012", "Customer@123", UserRole.CUSTOMER);
            User quang = ensureUser("Lê Văn Quang", "quang.player@sportevent.vn", "0913000013", "Customer@123", UserRole.CUSTOMER);
            Venue court = venueRepository.findByOwnerId(ownerId).stream()
                    .filter(Venue::isActive).filter(v -> v.getStatus() == VenueStatus.APPROVED).findFirst().orElse(null);
            LocalDate today = LocalDate.now();
            var atCourt = pickupService.create(quang.getEmail(), new sportevent083.DANTsportevent083.pickup.service.PickupService.CreateRequest(
                    null, court == null ? null : court.getId(), court == null ? "Bóng đá" : court.getSportName(), court == null ? "Thủ Đức" : null,
                    court == null ? "TP. Hồ Chí Minh" : null, today.plusDays(2), "19:00", "20:30",
                    4, "Trung bình", 60000.0, "Thiếu 4 bạn đá sân 7, chia tiền sân đều. Đủ người là chốt sân ngay."));
            pickupService.create(lan.getEmail(), new sportevent083.DANTsportevent083.pickup.service.PickupService.CreateRequest(
                    null, null, "Pickleball", "Quận 7", "TP. Hồ Chí Minh", today.plusDays(3), "06:00", "07:30",
                    2, "Mới chơi", 50000.0, "Tìm 2 bạn đánh đôi buổi sáng, chưa đặt sân, đủ người sẽ đặt."));
            pickupService.create(tuan.getEmail(), new sportevent083.DANTsportevent083.pickup.service.PickupService.CreateRequest(
                    null, null, "Cầu lông", "Tân Bình", "TP. Hồ Chí Minh", today.plusDays(4), "18:00", "20:00",
                    1, "Khá", 40000.0, "Cần thêm 1 người đánh đôi nam."));
            // The demo customer has asked to join the first game, so the host has a request to accept.
            pickupService.join(customer.getEmail(), atCourt.id(),
                    new sportevent083.DANTsportevent083.pickup.service.PickupService.JoinRequest(1, "Mình đá hậu vệ, tham gia được nhé."));
        } catch (RuntimeException e) {
            log.warn("Bỏ qua dữ liệu mẫu ghép kèo: {}", e.getMessage());
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.venue.repository.VenueBlockRepository venueBlockRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.venue.repository.VenueRentalRequestRepository rentalRequestRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.complaint.repository.ComplaintRepository complaintRepository;

    /** Maintenance blocks, tournament rental requests and complaints, so every partner screen has something to act on. */
    private void seedPartnerOps(List<Venue> mine, User customer, User lan, User quang) {
        Venue first = mine.get(0);
        String[] firstSlots = first.getSlots().split(",");
        var slotBlock = new sportevent083.DANTsportevent083.venue.entity.VenueBlock();
        slotBlock.setVenueId(first.getId());
        slotBlock.setBlockDate(LocalDate.now().plusDays(1));
        slotBlock.setTimeSlot(firstSlots[firstSlots.length - 1].trim());
        slotBlock.setReason("Bảo trì hệ thống đèn");
        venueBlockRepository.save(slotBlock);
        var dayBlock = new sportevent083.DANTsportevent083.venue.entity.VenueBlock();
        dayBlock.setVenueId(mine.get(3).getId());
        dayBlock.setBlockDate(LocalDate.now().plusDays(3));
        dayBlock.setTimeSlot(sportevent083.DANTsportevent083.venue.entity.VenueBlock.WHOLE_DAY);
        dayBlock.setReason("Thay mặt cỏ nhân tạo");
        venueBlockRepository.save(dayBlock);

        User organizer = userRepository.findByEmailIgnoreCase("organizer@sportevent.vn").orElse(null);
        Tournament cup = organizer == null ? null : tournamentRepository.findByOrganizerId(organizer.getId()).stream()
                .filter(t -> t.getStatus() == TournamentStatus.OPEN).findFirst().orElse(null);
        if (cup != null) {
            var pending = new sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest();
            pending.setVenueId(first.getId());
            pending.setTournamentId(cup.getId());
            pending.setOrganizerId(organizer.getId());
            pending.setPlayDate(cup.getStartDate());
            pending.setTimeSlot(firstSlots[Math.min(2, firstSlots.length - 1)].trim());
            pending.setMatchLabel("Vòng bảng · Lượt 1 (bảng A)");
            pending.setNote("Cần sân trước giờ thi đấu 30 phút để khởi động, 2 đội 14 người.");
            rentalRequestRepository.save(pending);
            Venue second = mine.get(1);
            String[] secondSlots = second.getSlots().split(",");
            var rejected = new sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest();
            rejected.setVenueId(second.getId());
            rejected.setTournamentId(cup.getId());
            rejected.setOrganizerId(organizer.getId());
            rejected.setPlayDate(cup.getStartDate().plusDays(1));
            rejected.setTimeSlot(secondSlots[Math.min(3, secondSlots.length - 1)].trim());
            rejected.setMatchLabel("Vòng bảng · Lượt 2 (bảng B)");
            rejected.setStatus(sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest.Status.REJECTED);
            rejected.setOwnerNote("Khung giờ này đã có khách đặt cố định hằng tuần, mời BTC chọn 17:00 cùng ngày.");
            rejected.setDecidedAt(java.time.LocalDateTime.now().minusHours(3));
            rentalRequestRepository.save(rejected);
        }

        if (complaintRepository.count() > 0) return;
        Booking customerGame = bookingRepository.findAll().stream()
                .filter(b -> customer.getId().equals(b.getUserId()) && b.getBookingCode() != null && b.getBookingCode().startsWith("SE-OWN"))
                .findFirst().orElse(null);
        if (customerGame != null) {
            saveComplaint("KN100001", customer.getId(), sportevent083.DANTsportevent083.complaint.entity.Complaint.TargetType.BOOKING,
                    customerGame.getId(), customerGame.getBookingCode() + " · " + venueName(customerGame.getVenueId()),
                    venueOwner(customerGame.getVenueId()), "Đèn sân bật trễ 15 phút",
                    "Đội tôi đến đúng giờ nhưng sân chưa bật đèn, phải chờ 15 phút mới đá được. Mong được bù giờ hoặc giảm giá.",
                    sportevent083.DANTsportevent083.complaint.entity.Complaint.Status.OPEN, null);
        }
        saveComplaint("KN100002", lan.getId(), sportevent083.DANTsportevent083.complaint.entity.Complaint.TargetType.VENUE,
                mine.get(2).getId(), mine.get(2).getName(), mine.get(2).getOwnerId(), "Thu phí gửi xe ngoài bảng giá",
                "Bảo vệ thu 10.000đ/xe máy trong khi trang sân ghi gửi xe miễn phí. Đề nghị kiểm tra lại.",
                sportevent083.DANTsportevent083.complaint.entity.Complaint.Status.RESOLVED,
                "Chủ sân xác nhận do nhân viên mới làm sai, đã hoàn lại tiền và nhắc nhở nhân viên.");
        venueReviewRepository.findAll().stream().filter(r -> r.getRating() != null && r.getRating() == 1).findFirst()
                .ifPresent(r -> saveComplaint("KN100003", quang.getId(),
                        sportevent083.DANTsportevent083.complaint.entity.Complaint.TargetType.REVIEW, r.getId(),
                        "Đánh giá 1★ tại " + venueName(r.getVenueId()), null, "Đánh giá chứa quảng cáo, số điện thoại",
                        "Đánh giá này dụ khách liên hệ Zalo để đặt sân ngoài ứng dụng, có dấu hiệu lừa đảo.",
                        sportevent083.DANTsportevent083.complaint.entity.Complaint.Status.IN_PROGRESS, null));
    }

    private void saveComplaint(String code, Long reporterId, sportevent083.DANTsportevent083.complaint.entity.Complaint.TargetType type,
                               Long targetId, String label, Long responsibleId, String subject, String content,
                               sportevent083.DANTsportevent083.complaint.entity.Complaint.Status status, String resolution) {
        var c = new sportevent083.DANTsportevent083.complaint.entity.Complaint();
        c.setCode(code);
        c.setReporterId(reporterId);
        c.setTargetType(type);
        c.setTargetId(targetId);
        c.setTargetLabel(label);
        c.setResponsibleId(responsibleId);
        c.setSubject(subject);
        c.setContent(content);
        c.setStatus(status);
        c.setResolution(resolution);
        if (status != sportevent083.DANTsportevent083.complaint.entity.Complaint.Status.OPEN) {
            c.setHandledAt(java.time.LocalDateTime.now().minusHours(2));
        }
        complaintRepository.save(c);
    }

    private String venueName(Long venueId) {
        return venueRepository.findById(venueId).map(Venue::getName).orElse("Sân");
    }

    private Long venueOwner(Long venueId) {
        return venueRepository.findById(venueId).map(Venue::getOwnerId).orElse(null);
    }

    private Booking saveOwnerBooking(Venue v, int slotIndex, LocalDate date, BookingStatus status, boolean paid, User who,
                                  int voucher, String noteOrReason, String code, String series) {
        String[] slots = v.getSlots().split(",");
        String slot = slots[Math.min(slotIndex, slots.length - 1)].trim();
        String[] parts = slot.split("-");
        LocalTime start = LocalTime.parse(parts[0].trim());
        LocalTime end = LocalTime.parse(parts[1].trim());
        var q = pricingQuotes.quote(v, date, start, end);
        double court = Math.max(0, q.courtPrice() - voucher);

        Booking b = new Booking();
        b.setBookingCode(code);
        b.setUserId(who.getId());
        b.setVenueId(v.getId());
        b.setBookingDate(date);
        b.setStartTime(start);
        b.setEndTime(end);
        b.setTimeSlot(slot);
        b.setCustomerName(who.getFullName());
        b.setCustomerPhone(who.getPhone());
        b.setCustomerEmail(who.getEmail());
        b.setBasePrice(q.basePrice());
        b.setPriceAdjustPercent(q.percent());
        b.setPriceRulesNote(q.rules().isEmpty() ? null : String.join(", ", q.rules()));
        if (voucher > 0) {
            b.setVoucherCode(voucher >= 50000 ? "SE-V50KDM" : "SE-V20KDM");
            b.setDiscountAmount((double) voucher);
        }
        b.setTotalPrice(court);
        b.setSeriesCode(series);
        if (status == BookingStatus.CANCELLED) b.setCancelReason(noteOrReason); else b.setNote(noteOrReason);
        if (status == BookingStatus.COMPLETED) {
            b.setPointsEarned((int) (court / 10000));
            // Finished games were checked in at the counter a few minutes before kick-off.
            b.setCheckedInAt(java.time.LocalDateTime.of(date, start).minusMinutes(5 + Math.abs(code.hashCode() % 20)));
        }
        b.setPaymentMethod(paid ? PaymentMethod.BANK_TRANSFER : PaymentMethod.CASH);
        b.setPaymentStatus(paid ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        b.setStatus(status);
        Booking saved = bookingRepository.save(b);
        if (paid) {
            Payment p = new Payment();
            p.setUserId(who.getId());
            p.setBookingId(saved.getId());
            p.setAmount(court);
            p.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
            p.setStatus(PaymentStatus.SUCCESS);
            p.setTransactionCode("TXN-" + code);
            paymentRepository.save(p);
        }
        return saved;
    }
}
