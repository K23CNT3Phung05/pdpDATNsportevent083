package sportevent083.DANTsportevent083.venue.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.promotion.service.PricingService;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueBlock;
import sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest;
import sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest.Status;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueBlockRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueRentalRequestRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Day-to-day court operations shared between owners and organizers:
 * owners close slots (maintenance, private holds) and decide on organizers' requests to rent a slot for a match.
 * Every action checks that the signed-in user owns the court or the tournament involved.
 */
@Service
public class VenueOpsService {

    public record BlockView(Long id, Long venueId, String venueName, LocalDate date, String timeSlot, String reason, LocalDateTime createdAt,
                            Integer courtNo, String courtName) { }

    /** courtNo empty closes every court of the venue. */
    public record BlockRequest(Long venueId, LocalDate date, String timeSlot, String reason, Integer courtNo) { }

    public record RentalView(Long id, Long venueId, String venueName, String venueAddress, Long tournamentId, String tournamentName,
                             String organizerName, String organizerPhone, LocalDate playDate, String timeSlot, String matchLabel,
                             String note, Status status, Double listedPrice, Double agreedPrice, String ownerNote,
                             Long bookingId, LocalDateTime decidedAt, LocalDateTime createdAt) { }

    /** timeSlots rents several slots of the day (or the whole day) in one go; timeSlot alone still rents one. */
    public record RentalRequest(Long venueId, Long tournamentId, LocalDate playDate, String timeSlot, List<String> timeSlots,
                                String matchLabel, String note) { }

    public record RentalDecision(Double agreedPrice, String note) { }

    private final VenueRepository venues;
    private final VenueBlockRepository blocks;
    private final VenueRentalRequestRepository rentals;
    private final BookingRepository bookings;
    private final TournamentRepository tournaments;
    private final UserRepository users;
    private final PricingService pricing;
    private final NotificationService notifications;

    public VenueOpsService(VenueRepository venues, VenueBlockRepository blocks, VenueRentalRequestRepository rentals,
                           BookingRepository bookings, TournamentRepository tournaments, UserRepository users,
                           PricingService pricing, NotificationService notifications) {
        this.venues = venues;
        this.blocks = blocks;
        this.rentals = rentals;
        this.bookings = bookings;
        this.tournaments = tournaments;
        this.users = users;
        this.pricing = pricing;
        this.notifications = notifications;
    }

    /* ---------------------------------------------------------------- slot blocks (owner) */

    public List<BlockView> listBlocks(String email, LocalDate from, LocalDate to) {
        Map<Long, Venue> mine = ownedVenues(user(email));
        if (mine.isEmpty()) return List.of();
        LocalDate start = from != null ? from : LocalDate.now().minusDays(7);
        LocalDate end = to != null ? to : start.plusDays(90);
        return blocks.findByVenueIdInAndBlockDateBetweenOrderByBlockDateAscTimeSlotAsc(mine.keySet(), start, end).stream()
                .map(b -> blockView(b, mine.get(b.getVenueId()))).toList();
    }

    @Transactional
    public BlockView addBlock(String email, BlockRequest request) {
        if (request == null || request.venueId() == null || request.date() == null) {
            throw new IllegalArgumentException("Vui lòng chọn sân và ngày cần khóa.");
        }
        Venue venue = ownedVenue(user(email), request.venueId());
        if (request.date().isBefore(LocalDate.now())) throw new IllegalArgumentException("Không thể khóa lịch của ngày đã qua.");
        String slot = request.timeSlot() == null || request.timeSlot().isBlank() || VenueBlock.WHOLE_DAY.equalsIgnoreCase(request.timeSlot().trim())
                ? VenueBlock.WHOLE_DAY : request.timeSlot().trim();
        if (!VenueBlock.WHOLE_DAY.equals(slot) && slotsOf(venue).stream().noneMatch(s -> s.equalsIgnoreCase(slot))) {
            throw new IllegalArgumentException("Khung giờ không thuộc lịch hoạt động của sân.");
        }
        Integer court = request.courtNo();
        if (court != null && (court < 1 || court > venue.courtList().size())) throw new IllegalArgumentException("Sân con không tồn tại.");
        List<Booking> taken = bookings.findByVenueIdAndBookingDateAndStatusNot(venue.getId(), request.date(), BookingStatus.CANCELLED).stream()
                .filter(b -> VenueBlock.WHOLE_DAY.equals(slot) || slot.equalsIgnoreCase(labelOf(b)))
                .filter(b -> court == null || court.equals(b.getCourtNo() == null ? 1 : b.getCourtNo())).toList();
        if (!taken.isEmpty()) {
            Booking b = taken.get(0);
            throw new IllegalStateException("Khung giờ " + labelOf(b) + (venue.courtList().size() > 1 ? " (" + venue.courtName(b.getCourtNo()) + ")" : "")
                    + " đã có khách " + b.getCustomerName() + " (" + b.getBookingCode()
                    + "). Hãy hủy hoặc dời lịch của khách trước khi khóa.");
        }
        VenueBlock existing = blocks.findByVenueIdAndBlockDate(venue.getId(), request.date()).stream()
                .filter(b -> b.getTimeSlot().equalsIgnoreCase(slot) && java.util.Objects.equals(b.getCourtNo(), court)).findFirst().orElse(null);
        VenueBlock block = existing != null ? existing : new VenueBlock();
        block.setVenueId(venue.getId());
        block.setBlockDate(request.date());
        block.setTimeSlot(slot);
        block.setCourtNo(court);
        block.setReason(trim(request.reason(), 200, "Bảo trì sân"));
        return blockView(blocks.save(block), venue);
    }

    @Transactional
    public void removeBlock(String email, Long blockId) {
        VenueBlock block = blocks.findById(blockId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch khóa."));
        ownedVenue(user(email), block.getVenueId());
        blocks.delete(block);
    }

    /* ---------------------------------------------------------------- rental requests */

    /** Organizer: ask an owner for one or more slots of a day to play matches of one of the organizer's tournaments. */
    @Transactional
    public List<RentalView> requestRental(String email, RentalRequest request) {
        User organizer = user(email);
        List<String> wanted = request == null ? List.of() : java.util.stream.Stream.concat(
                        request.timeSlots() == null ? java.util.stream.Stream.<String>empty() : request.timeSlots().stream(),
                        java.util.stream.Stream.ofNullable(request.timeSlot()))
                .filter(s -> s != null && !s.isBlank()).map(String::trim).distinct().toList();
        if (request == null || request.venueId() == null || request.tournamentId() == null || request.playDate() == null || wanted.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn giải, sân, ngày và khung giờ.");
        }
        Tournament tournament = tournaments.findById(request.tournamentId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu."));
        if (!organizer.getId().equals(tournament.getOrganizerId())) throw new SecurityException("Bạn chỉ thuê sân cho giải của mình.");
        Venue venue = venues.findById(request.venueId())
                .filter(v -> v.isActive() && v.getStatus() == VenueStatus.APPROVED)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân đang hoạt động."));
        if (request.playDate().isBefore(LocalDate.now())) throw new IllegalArgumentException("Ngày thi đấu đã qua.");
        List<VenueRentalRequest> pending = rentals.findByOrganizerIdOrderByCreatedAtDesc(organizer.getId()).stream()
                .filter(r -> r.getStatus() == Status.PENDING && r.getVenueId().equals(venue.getId()) && r.getPlayDate().equals(request.playDate()))
                .toList();
        // Check every slot first, so a request either goes through whole or not at all.
        for (String slot : wanted) {
            if (slotsOf(venue).stream().noneMatch(s -> s.equalsIgnoreCase(slot))) {
                throw new IllegalArgumentException("Khung giờ " + slot + " không thuộc lịch hoạt động của sân.");
            }
            ensureFree(venue, request.playDate(), slot);
            if (pending.stream().anyMatch(r -> r.getTimeSlot().equalsIgnoreCase(slot))) {
                throw new IllegalStateException("Bạn đã gửi yêu cầu cho khung " + slot + ", hãy chờ chủ sân trả lời.");
            }
        }

        List<RentalView> saved = new java.util.ArrayList<>();
        for (String slot : wanted) {
            VenueRentalRequest r = new VenueRentalRequest();
            r.setVenueId(venue.getId());
            r.setTournamentId(tournament.getId());
            r.setOrganizerId(organizer.getId());
            r.setPlayDate(request.playDate());
            r.setTimeSlot(slot);
            r.setMatchLabel(trim(request.matchLabel(), 150, null));
            r.setNote(trim(request.note(), 500, null));
            saved.add(rentalView(rentals.save(r)));
        }
        String what = wanted.size() == 1 ? wanted.get(0) : wanted.size() + " khung giờ (" + String.join(", ", wanted) + ")";
        notifications.notifyUser(venue.getOwnerId(), "Yêu cầu thuê sân cho giải đấu",
                tournament.getName() + " muốn thuê " + venue.getName() + " ngày " + request.playDate() + " " + what + ".", "RENTAL");
        return saved;
    }

    public List<RentalView> organizerRentals(String email) {
        return rentals.findByOrganizerIdOrderByCreatedAtDesc(user(email).getId()).stream().map(this::rentalView).toList();
    }

    @Transactional
    public RentalView cancelRental(String email, Long id) {
        VenueRentalRequest r = rentals.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu thuê sân."));
        if (!user(email).getId().equals(r.getOrganizerId())) throw new SecurityException("Bạn không có quyền với yêu cầu này.");
        if (r.getStatus() != Status.PENDING) throw new IllegalStateException("Chỉ hủy được yêu cầu đang chờ chủ sân trả lời.");
        r.setStatus(Status.CANCELLED);
        r.setDecidedAt(LocalDateTime.now());
        return rentalView(rentals.save(r));
    }

    public List<RentalView> ownerRentals(String email) {
        Map<Long, Venue> mine = ownedVenues(user(email));
        if (mine.isEmpty()) return List.of();
        return rentals.findByVenueIdInOrderByCreatedAtDesc(mine.keySet()).stream().map(this::rentalView).toList();
    }

    /** Owner accepts: the slot is booked for the organizer and appears on the owner's schedule and revenue. */
    @Transactional
    public RentalView approveRental(String email, Long id, RentalDecision decision) {
        User owner = user(email);
        VenueRentalRequest r = rentals.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu thuê sân."));
        Venue venue = ownedVenue(owner, r.getVenueId());
        if (r.getStatus() != Status.PENDING) throw new IllegalStateException("Yêu cầu này đã được xử lý.");
        venues.lockById(venue.getId()); // same per-venue lock as customer bookings, so a customer cannot take the slot meanwhile
        ensureFree(venue, r.getPlayDate(), r.getTimeSlot());
        LocalTime[] t = parse(r.getTimeSlot());
        int courtNo = courtCalendar.pickCourt(venue, r.getPlayDate(), t[0], t[1], null);
        var quote = pricing.quote(venue, r.getPlayDate(), t[0], t[1]);
        double price = decision != null && decision.agreedPrice() != null && decision.agreedPrice() >= 0
                ? Math.round(decision.agreedPrice()) : quote.courtPrice();
        User organizer = users.findById(r.getOrganizerId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ban tổ chức."));
        String tournamentName = tournaments.findById(r.getTournamentId()).map(Tournament::getName).orElse("giải đấu");

        Booking b = new Booking();
        b.setBookingCode("SE-GD" + String.format("%05d", r.getId()));
        b.setUserId(organizer.getId());
        b.setVenueId(venue.getId());
        b.setBookingDate(r.getPlayDate());
        b.setStartTime(t[0]);
        b.setEndTime(t[1]);
        b.setTimeSlot(r.getTimeSlot());
        b.setCourtNo(courtNo);
        b.setDepositAmount(0.0);
        b.setPaidAmount(0.0);
        b.setCustomerName(organizer.getFullName() + " (BTC)");
        b.setCustomerPhone(organizer.getPhone());
        b.setCustomerEmail(organizer.getEmail());
        b.setBasePrice(quote.basePrice());
        b.setPriceAdjustPercent(0);
        b.setTotalPrice(price);
        b.setNote("Thuê sân cho " + tournamentName + (r.getMatchLabel() != null ? " · " + r.getMatchLabel() : ""));
        b.setPaymentMethod(PaymentMethod.CASH);
        b.setPaymentStatus(PaymentStatus.PENDING);
        b.setStatus(BookingStatus.CONFIRMED);
        Booking saved = bookings.save(b);

        r.setStatus(Status.APPROVED);
        r.setAgreedPrice(price);
        r.setOwnerNote(trim(decision == null ? null : decision.note(), 300, null));
        r.setBookingId(saved.getId());
        r.setDecidedAt(LocalDateTime.now());
        notifications.notifyUser(organizer.getId(), "Chủ sân đã nhận lịch thuê sân",
                venue.getName() + " · " + r.getPlayDate() + " " + r.getTimeSlot() + " · " + String.format("%,.0fđ", price).replace(',', '.'), "RENTAL");
        return rentalView(rentals.save(r));
    }

    @Transactional
    public RentalView rejectRental(String email, Long id, RentalDecision decision) {
        VenueRentalRequest r = rentals.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu thuê sân."));
        Venue venue = ownedVenue(user(email), r.getVenueId());
        if (r.getStatus() != Status.PENDING) throw new IllegalStateException("Yêu cầu này đã được xử lý.");
        String reason = trim(decision == null ? null : decision.note(), 300, null);
        if (reason == null) throw new IllegalArgumentException("Vui lòng ghi lý do từ chối để ban tổ chức biết.");
        r.setStatus(Status.REJECTED);
        r.setOwnerNote(reason);
        r.setDecidedAt(LocalDateTime.now());
        notifications.notifyUser(r.getOrganizerId(), "Chủ sân từ chối lịch thuê sân",
                venue.getName() + " · " + r.getPlayDate() + " " + r.getTimeSlot() + ": " + reason, "RENTAL");
        return rentalView(rentals.save(r));
    }

    /* ---------------------------------------------------------------- helpers */

    /** The slot still has at least one free court (a tournament match takes one court). */
    private void ensureFree(Venue venue, LocalDate date, String slot) {
        LocalTime[] t = parse(slot);
        var day = courtCalendar.day(venue, date);
        if (day.venueBlocked(t[0], t[1])) {
            throw new IllegalStateException("Khung giờ " + slot + " ngày " + date + " đang bị chủ sân khóa.");
        }
        if (day.free(t[0], t[1]).isEmpty()) {
            throw new IllegalStateException("Khung giờ " + slot + " ngày " + date + " đã kín sân.");
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.booking.service.CourtCalendar courtCalendar;

    private User user(String email) {
        if (email == null || email.isBlank()) throw new SecurityException("Bạn cần đăng nhập.");
        return users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    private Map<Long, Venue> ownedVenues(User owner) {
        return venues.findByOwnerId(owner.getId()).stream().collect(Collectors.toMap(Venue::getId, Function.identity()));
    }

    private Venue ownedVenue(User owner, Long venueId) {
        Venue venue = venues.findById(venueId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (!owner.getId().equals(venue.getOwnerId())) throw new SecurityException("Bạn chỉ thao tác được trên sân của mình.");
        return venue;
    }

    private static List<String> slotsOf(Venue venue) {
        return venue.getSlots() == null ? List.of() : Arrays.stream(venue.getSlots().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private static String labelOf(Booking b) {
        if (b.getTimeSlot() != null && !b.getTimeSlot().isBlank()) return b.getTimeSlot().trim();
        return String.format("%s - %s", b.getStartTime().toString().substring(0, 5), b.getEndTime().toString().substring(0, 5));
    }

    private static LocalTime[] parse(String slot) {
        String[] parts = slot.split("-");
        return new LocalTime[]{LocalTime.parse(parts[0].trim()), LocalTime.parse(parts[1].trim())};
    }

    private static String trim(String value, int max, String fallback) {
        if (value == null || value.isBlank()) return fallback;
        String v = value.trim();
        return v.length() <= max ? v : v.substring(0, max);
    }

    private BlockView blockView(VenueBlock b, Venue venue) {
        return new BlockView(b.getId(), b.getVenueId(), venue == null ? null : venue.getName(), b.getBlockDate(), b.getTimeSlot(), b.getReason(), b.getCreatedAt(),
                b.getCourtNo(), b.getCourtNo() == null || venue == null ? null : venue.courtName(b.getCourtNo()));
    }

    private RentalView rentalView(VenueRentalRequest r) {
        Venue venue = venues.findById(r.getVenueId()).orElse(null);
        User organizer = users.findById(r.getOrganizerId()).orElse(null);
        Double listed = null;
        if (venue != null && venue.getPricePerHour() != null) {
            try {
                LocalTime[] t = parse(r.getTimeSlot());
                listed = pricing.quote(venue, r.getPlayDate(), t[0], t[1]).courtPrice();
            } catch (RuntimeException ignored) { /* malformed slot: no listed price */ }
        }
        return new RentalView(r.getId(), r.getVenueId(), venue == null ? "Sân đã lưu trữ" : venue.getName(), venue == null ? null : venue.getAddress(),
                r.getTournamentId(), tournaments.findById(r.getTournamentId()).map(Tournament::getName).orElse("Giải đấu"),
                organizer == null ? null : organizer.getFullName(), organizer == null ? null : organizer.getPhone(),
                r.getPlayDate(), r.getTimeSlot(), r.getMatchLabel(), r.getNote(), r.getStatus(), listed, r.getAgreedPrice(),
                r.getOwnerNote(), r.getBookingId(), r.getDecidedAt(), r.getCreatedAt());
    }
}
