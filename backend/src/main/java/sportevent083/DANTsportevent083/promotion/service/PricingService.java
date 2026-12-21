package sportevent083.DANTsportevent083.promotion.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.booking.service.CourtCalendar;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.PriceRuleRequest;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.PriceRuleResponse;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.SlotPrice;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.VenuePricing;
import sportevent083.DANTsportevent083.promotion.entity.PriceRule;
import sportevent083.DANTsportevent083.promotion.repository.PriceRuleRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Court prices by day and hour. The base price is the venue's price per hour; every active rule that
 * matches the slot adds its percent (discounts are negative), the total is kept within -70%..+100%,
 * and the result is rounded to the nearest 1.000đ.
 */
@Service
public class PricingService {

    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");

    public record SlotQuote(double basePrice, int percent, double adjustAmount, double courtPrice, List<String> rules) { }

    private final PriceRuleRepository rules;
    private final VenueRepository venues;
    private final UserRepository users;
    private final BookingRepository bookings;

    public PricingService(PriceRuleRepository rules, VenueRepository venues, UserRepository users, BookingRepository bookings) {
        this.rules = rules;
        this.venues = venues;
        this.users = users;
        this.bookings = bookings;
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.venue.repository.VenueBlockRepository venueBlocks;

    // CN: Tinh gia mot khung gio theo quy tac gia (gio vang, cuoi tuan)
    public SlotQuote quote(Venue venue, LocalDate date, LocalTime start, LocalTime end) {
        return quote(venue, date, start, end, rules.findByVenueIdAndActiveTrue(venue.getId()));
    }

    SlotQuote quote(Venue venue, LocalDate date, LocalTime start, LocalTime end, List<PriceRule> active) {
        long minutes = Duration.between(start, end).toMinutes();
        double base = Math.round(Math.max(1.0, minutes / 60.0) * venue.getPricePerHour());
        List<PriceRule> matched = active.stream().filter(r -> r.matches(date, start)).toList();
        int percent = Math.max(-70, Math.min(100, matched.stream().mapToInt(PriceRule::getPercent).sum()));
        double court = roundThousand(base * (100 + percent) / 100.0);
        List<String> names = matched.stream()
                .map(r -> r.getName() + " " + (r.getPercent() > 0 ? "+" : "") + r.getPercent() + "%").toList();
        return new SlotQuote(base, percent, court - base, court, names);
    }

    public VenuePricing venuePricing(Long venueId, LocalDate date) {
        Venue venue = venues.findById(venueId)
                .filter(v -> v.isActive() && v.getStatus() == VenueStatus.APPROVED)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân với ID: " + venueId));
        LocalDate day = date != null ? date : LocalDate.now();
        return build(venue, day, rules.findByVenueIdAndActiveTrue(venueId),
                bookings.findByVenueIdAndBookingDateAndStatusNot(venueId, day, BookingStatus.CANCELLED),
                venueBlocks.findByVenueIdAndBlockDate(venueId, day));
    }

    /**
     * The same day's price list for every bookable venue in one go (three queries in total), so the venue search
     * page does not have to ask once per venue.
     */
    public List<VenuePricing> allVenuePricing(LocalDate date) {
        LocalDate day = date != null ? date : LocalDate.now();
        var rulesByVenue = rules.findByActiveTrue().stream().collect(Collectors.groupingBy(PriceRule::getVenueId));
        var bookingsByVenue = bookings.findByBookingDateAndStatusNot(day, BookingStatus.CANCELLED).stream()
                .collect(Collectors.groupingBy(b -> b.getVenueId()));
        var blocksByVenue = venueBlocks.findByBlockDate(day).stream()
                .collect(Collectors.groupingBy(b -> b.getVenueId()));
        return venues.findByStatus(VenueStatus.APPROVED).stream()
                .filter(v -> v.isActive() && v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .map(v -> build(v, day, rulesByVenue.getOrDefault(v.getId(), List.of()),
                        bookingsByVenue.getOrDefault(v.getId(), List.of()),
                        blocksByVenue.getOrDefault(v.getId(), List.of())))
                .toList();
    }

    private VenuePricing build(Venue venue, LocalDate day, List<PriceRule> active,
                               List<sportevent083.DANTsportevent083.booking.entity.Booking> dayBookings,
                               List<sportevent083.DANTsportevent083.venue.entity.VenueBlock> blocks) {
        Long venueId = venue.getId();
        // Same court arithmetic as booking itself: a slot is sold out only when every court is taken.
        CourtCalendar.Day calendar = new CourtCalendar.Day(venue, dayBookings, blocks);
        List<SlotPrice> slots = new ArrayList<>();
        for (String label : slotLabels(venue)) {
            LocalTime[] t = parse(label);
            if (t == null) continue;
            SlotQuote q = quote(venue, day, t[0], t[1], active);
            boolean past = day.isBefore(LocalDate.now()) || (day.isEqual(LocalDate.now()) && !t[0].isAfter(LocalTime.now()));
            boolean blocked = calendar.venueBlocked(t[0], t[1]);
            List<Integer> free = calendar.free(t[0], t[1]);
            slots.add(new SlotPrice(label, t[0], t[1], q.basePrice(), q.courtPrice(), q.percent(), q.rules(),
                    free.isEmpty(), past, blocked, calendar.courtCount(), free));
        }
        double min = slots.stream().mapToDouble(SlotPrice::finalPrice).min().orElse(venue.getPricePerHour());
        double max = slots.stream().mapToDouble(SlotPrice::finalPrice).max().orElse(venue.getPricePerHour());
        boolean weekend = day.getDayOfWeek() == DayOfWeek.SATURDAY || day.getDayOfWeek() == DayOfWeek.SUNDAY;
        List<PriceRuleResponse> ruleList = active.stream().map(PriceRuleResponse::from).toList();
        return new VenuePricing(venueId, day, weekend, venue.getPricePerHour(), min, max, slots, ruleList);
    }

    /* ---------- Owner management ---------- */

    public List<PriceRuleResponse> listForOwner(String email, Long venueId) {
        ownedVenue(email, venueId);
        return rules.findByVenueIdOrderByIdAsc(venueId).stream().map(PriceRuleResponse::from).toList();
    }

    @Transactional
    public PriceRuleResponse create(String email, Long venueId, PriceRuleRequest request) {
        ownedVenue(email, venueId);
        PriceRule rule = new PriceRule();
        rule.setVenueId(venueId);
        apply(rule, request);
        return PriceRuleResponse.from(rules.save(rule));
    }

    @Transactional
    public PriceRuleResponse update(String email, Long ruleId, PriceRuleRequest request) {
        PriceRule rule = rules.findById(ruleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khung giá."));
        ownedVenue(email, rule.getVenueId());
        apply(rule, request);
        return PriceRuleResponse.from(rules.save(rule));
    }

    @Transactional
    public void delete(String email, Long ruleId) {
        PriceRule rule = rules.findById(ruleId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khung giá."));
        ownedVenue(email, rule.getVenueId());
        rules.delete(rule);
    }

    /** Suggested pricing: cheaper weekday mornings and early afternoons, a small evening peak, a weekend discount. */
    @Transactional
    public void seedDefaults(Long venueId) {
        if (rules.existsByVenueId(venueId)) return;
        rules.save(rule(venueId, "Giờ vàng buổi sáng", "1,2,3,4,5", "05:00", "09:00", -20));
        rules.save(rule(venueId, "Giờ thấp điểm trưa", "1,2,3,4,5", "09:00", "16:00", -15));
        rules.save(rule(venueId, "Cao điểm buổi tối", "1,2,3,4,5", "17:00", "21:00", 10));
        rules.save(rule(venueId, "Ưu đãi cuối tuần", "6,7", null, null, -10));
    }

    private static PriceRule rule(Long venueId, String name, String days, String start, String end, int percent) {
        PriceRule r = new PriceRule();
        r.setVenueId(venueId);
        r.setName(name);
        r.setDaysOfWeek(days);
        r.setStartTime(start == null ? null : LocalTime.parse(start));
        r.setEndTime(end == null ? null : LocalTime.parse(end));
        r.setPercent(percent);
        r.setActive(true);
        return r;
    }

    private void apply(PriceRule rule, PriceRuleRequest request) {
        List<Integer> days = request.days() == null ? List.of() : request.days().stream()
                .filter(d -> d != null && d >= 1 && d <= 7).distinct().sorted().toList();
        if (request.days() != null && !request.days().isEmpty() && days.isEmpty()) {
            throw new IllegalArgumentException("Ngày áp dụng không hợp lệ.");
        }
        boolean hasStart = request.startTime() != null, hasEnd = request.endTime() != null;
        if (hasStart != hasEnd) throw new IllegalArgumentException("Vui lòng nhập đủ giờ bắt đầu và giờ kết thúc, hoặc để trống cả hai để áp dụng cả ngày.");
        if (hasStart && !request.startTime().isBefore(request.endTime())) {
            throw new IllegalArgumentException("Giờ bắt đầu phải trước giờ kết thúc.");
        }
        if (request.percent() == 0) throw new IllegalArgumentException("Phần trăm điều chỉnh phải khác 0.");
        rule.setName(request.name().trim());
        rule.setDaysOfWeek(days.isEmpty() || days.size() == 7 ? "" : days.stream().map(String::valueOf).collect(Collectors.joining(",")));
        rule.setStartTime(request.startTime());
        rule.setEndTime(request.endTime());
        rule.setPercent(request.percent());
        rule.setActive(request.active() == null || request.active());
    }

    private Venue ownedVenue(String email, Long venueId) {
        User user = users.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Venue venue = venues.findById(venueId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (user.getRole() != UserRole.ADMIN && !venue.getOwnerId().equals(user.getId())) {
            throw new SecurityException("Bạn chỉ quản lý được bảng giá của sân mình.");
        }
        return venue;
    }

    private static List<String> slotLabels(Venue venue) {
        String raw = venue.getSlots() == null || venue.getSlots().isBlank() ? Venue.DEFAULT_SLOTS : venue.getSlots();
        return Arrays.stream(raw.split(",")).map(String::trim).filter(s -> !s.isBlank()).toList();
    }

    private static LocalTime[] parse(String label) {
        String[] p = label.split("-");
        if (p.length != 2) return null;
        try {
            return new LocalTime[]{LocalTime.parse(p[0].trim(), HM), LocalTime.parse(p[1].trim(), HM)};
        } catch (Exception e) {
            return null;
        }
    }

    private static double roundThousand(double value) {
        return Math.max(0, Math.round(value / 1000.0) * 1000.0);
    }
}
