package sportevent083.DANTsportevent083.pickup.service;

import jakarta.transaction.Transactional;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.booking.service.BookingService;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.pickup.entity.PickupGame;
import sportevent083.DANTsportevent083.pickup.entity.PickupMember;
import sportevent083.DANTsportevent083.pickup.repository.PickupGameRepository;
import sportevent083.DANTsportevent083.pickup.repository.PickupMemberRepository;
import sportevent083.DANTsportevent083.sport.SportKeys;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Pickup games ("ghép kèo"), the way live apps run them:
 * <ul>
 *   <li><b>Cáp kèo trước:</b> a player opens a game for a sport, day and time at the venue they want (or just an area),
 *       gathers players, then books the court and attaches the booking ({@link #attach}).</li>
 *   <li><b>Đã có sân:</b> a player who already booked opens a game from that booking.</li>
 * </ul>
 * Others ask to join; the host accepts or declines. Phone numbers are shared only between the host and accepted players.
 * If the attached booking is cancelled, the game goes back to "chưa có sân" and everyone is told.
 */
@Service
public class PickupService {

    public static final List<String> LEVELS = List.of("Mọi trình độ", "Mới chơi", "Trung bình", "Khá", "Giỏi");
    private static final Set<PickupGame.Status> ACTIVE = EnumSet.of(PickupGame.Status.OPEN, PickupGame.Status.FULL, PickupGame.Status.CLOSED);
    private static final Set<PickupMember.Status> LIVE = EnumSet.of(PickupMember.Status.PENDING, PickupMember.Status.ACCEPTED);

    /** Same notice as cancelling a booking: inside it, dropping out leaves the others short-handed with no time to replace you. */
    @org.springframework.beans.factory.annotation.Value("${app.booking.cancel-before-hours:3}")
    private int cancelBeforeHours = 3;

    private boolean tooLate(PickupGame g) {
        return !LocalDateTime.now().isBefore(LocalDateTime.of(g.getPlayDate(), g.getStartTime()).minusHours(cancelBeforeHours));
    }
    private static final DateTimeFormatter DM = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");
    /** Same window as the booking page, so a game opened ahead can always be booked. */
    private static final int MAX_DAYS_AHEAD = 13;
    private static final double MAX_PRICE_NO_BOOKING = 2_000_000;

    /**
     * Either bookingId (game from an existing booking) or the wanted game: sportName, playDate, startTime, endTime and
     * venueId (the venue the host wants) or area/provinceName.
     */
    public record CreateRequest(Long bookingId, Long venueId, String sportName, String area, String provinceName,
                                LocalDate playDate, String startTime, String endTime,
                                Integer neededPlayers, String level, Double pricePerPlayer, String note) {
        /** Old clients send only the booking and the game details. */
        public CreateRequest(Long bookingId, Integer neededPlayers, String level, Double pricePerPlayer, String note) {
            this(bookingId, null, null, null, null, null, null, null, neededPlayers, level, pricePerPlayer, note);
        }
    }

    /** Host edits. Day, time and venue can change only while no court is booked. */
    public record UpdateRequest(Integer neededPlayers, String level, Double pricePerPlayer, String note,
                                Long venueId, String area, String provinceName, LocalDate playDate, String startTime, String endTime) { }

    public record JoinRequest(Integer players, String message) { }

    public record MemberView(Long id, Long userId, String name, String phone, Integer players, String message,
                             PickupMember.Status status, LocalDateTime createdAt) { }

    public record GameView(Long id, Long bookingId, String bookingCode, Long venueId, String venueName, String venueAddress,
                           String provinceName, Double lat, Double lng, String courtName, String sportKey, String sportName,
                           LocalDate playDate, LocalTime startTime, LocalTime endTime, String timeSlot,
                           Long hostId, String hostName, String hostPhone,
                           int neededPlayers, int acceptedPlayers, int spotsLeft, int pendingRequests,
                           String level, Double pricePerPlayer, String note, PickupGame.Status status,
                           boolean host, PickupMember.Status myStatus, Long myMemberId, Double distanceKm,
                           List<MemberView> members, LocalDateTime createdAt,
                           /** true once a court booking is attached and still on. */
                           boolean hasCourt,
                           /** PENDING (waiting for the deposit) or CONFIRMED when a booking is attached. */
                           String bookingStatus,
                           String area) { }

    private final PickupGameRepository games;
    private final PickupMemberRepository members;
    private final BookingRepository bookings;
    private final VenueRepository venues;
    private final UserRepository users;
    private final NotificationService notifications;

    public PickupService(PickupGameRepository games, PickupMemberRepository members, BookingRepository bookings,
                         VenueRepository venues, UserRepository users, NotificationService notifications) {
        this.games = games;
        this.members = members;
        this.bookings = bookings;
        this.venues = venues;
        this.users = users;
        this.notifications = notifications;
    }

    /* ------------------------------------------------------------------ reading */

    /** Upcoming games anyone can browse, nearest first when a position is given, otherwise soonest first. */
    public List<GameView> list(String viewerEmail, String sport, String province, Double lat, Double lng, boolean openOnly) {
        return list(viewerEmail, sport, province, lat, lng, openOnly, null, null);
    }

    public List<GameView> list(String viewerEmail, String sport, String province, Double lat, Double lng, boolean openOnly,
                               Long venueId, LocalDate date) {
        User viewer = viewerOrNull(viewerEmail);
        LocalDateTime now = LocalDateTime.now();
        Set<PickupGame.Status> statuses = openOnly ? EnumSet.of(PickupGame.Status.OPEN) : EnumSet.of(PickupGame.Status.OPEN, PickupGame.Status.FULL);
        List<PickupGame> found = games.findByPlayDateGreaterThanEqualAndStatusInOrderByPlayDateAscStartTimeAsc(LocalDate.now(), statuses).stream()
                .filter(g -> LocalDateTime.of(g.getPlayDate(), g.getStartTime()).isAfter(now))
                .filter(g -> venueId == null || venueId.equals(g.getVenueId()))
                .filter(g -> date == null || date.equals(g.getPlayDate()))
                .toList();
        Map<Long, Venue> venueMap = venueMap(found);
        String s = norm(sport), p = norm(province);
        List<GameView> views = views(found, venueMap, viewer, lat, lng).stream()
                .filter(v -> s.isEmpty() || norm(v.sportKey()).equals(s) || norm(v.sportName()).contains(s))
                .filter(v -> p.isEmpty() || norm(v.provinceName()).contains(p) || norm(v.venueAddress()).contains(p) || norm(v.area()).contains(p))
                .collect(Collectors.toCollection(ArrayList::new));
        if (lat != null && lng != null) {
            views.sort(Comparator.comparing(v -> v.distanceKm() == null ? Double.MAX_VALUE : v.distanceKm()));
        }
        return views;
    }

    public GameView get(String viewerEmail, Long id) {
        PickupGame g = game(id);
        return views(List.of(g), venueMap(List.of(g)), viewerOrNull(viewerEmail), null, null).get(0);
    }

    /** Games I host and games I asked to join, soonest upcoming first, then past ones. */
    public List<GameView> mine(String email) {
        User me = user(email);
        Map<Long, PickupGame> all = new LinkedHashMap<>();
        games.findByHostIdOrderByPlayDateDescStartTimeDesc(me.getId()).forEach(g -> all.put(g.getId(), g));
        List<Long> joined = members.findByUserIdOrderByCreatedAtDesc(me.getId()).stream().map(PickupMember::getGameId).distinct().toList();
        games.findAllById(joined).forEach(g -> all.putIfAbsent(g.getId(), g));
        LocalDateTime now = LocalDateTime.now();
        Comparator<PickupGame> when = Comparator.comparing(PickupGame::getPlayDate).thenComparing(PickupGame::getStartTime);
        List<PickupGame> upcoming = all.values().stream().filter(g -> !LocalDateTime.of(g.getPlayDate(), g.getEndTime()).isBefore(now)).sorted(when).toList();
        List<PickupGame> past = all.values().stream().filter(g -> LocalDateTime.of(g.getPlayDate(), g.getEndTime()).isBefore(now)).sorted(when.reversed()).toList();
        List<PickupGame> list = new ArrayList<>(upcoming);
        list.addAll(past);
        return views(list, venueMap(list), me, null, null);
    }

    /* ------------------------------------------------------------------ host actions */

    @Transactional
    // CN: Xu ly tao keo ghep doi
    public GameView create(String email, CreateRequest req) {
        User host = user(email);
        if (req == null) throw new IllegalArgumentException("Thiếu thông tin kèo.");
        int needed = req.neededPlayers() == null ? 0 : req.neededPlayers();
        if (needed < 1 || needed > 30) throw new IllegalArgumentException("Số người cần tìm từ 1 đến 30.");

        PickupGame g = new PickupGame();
        g.setHostId(host.getId());
        g.setNeededPlayers(needed);
        g.setLevel(level(req.level()));
        g.setNote(trim(req.note(), 500));
        g.setStatus(PickupGame.Status.OPEN);

        double maxPrice;
        if (req.bookingId() != null) {
            Booking b = hostBooking(host, req.bookingId());
            if (games.findFirstByBookingIdAndStatusIn(b.getId(), ACTIVE).isPresent()) throw new IllegalStateException("Lịch này đã có kèo đang mở.");
            Venue venue = venues.findById(b.getVenueId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
            applyBooking(g, b, venue);
            maxPrice = b.getTotalPrice();
        } else {
            LocalDate date = req.playDate();
            LocalTime start = time(req.startTime(), "giờ bắt đầu");
            LocalTime end = time(req.endTime(), "giờ kết thúc");
            checkWhen(date, start, end);
            g.setPlayDate(date);
            g.setStartTime(start);
            g.setEndTime(end);
            applyPlace(g, req.venueId(), req.sportName(), req.area(), req.provinceName());
            maxPrice = MAX_PRICE_NO_BOOKING;
        }
        g.setPricePerPlayer(price(req.pricePerPlayer(), maxPrice));
        return get(email, games.save(g).getId());
    }

    /** Host edits the game. Day, time and venue are fixed by the booking once a court is attached. */
    @Transactional
    public GameView update(String email, Long id, UpdateRequest req) {
        User host = user(email);
        PickupGame g = hostGame(host, id);
        if (g.getStatus() == PickupGame.Status.CANCELLED) throw new IllegalStateException("Kèo đã hủy.");
        if (req == null) return get(email, id);
        int acc = accepted(g.getId());
        List<String> changes = new ArrayList<>();
        if (req.neededPlayers() != null && req.neededPlayers() != g.getNeededPlayers().intValue()) {
            int n = req.neededPlayers();
            if (n < 1 || n > 30) throw new IllegalArgumentException("Số người cần tìm từ 1 đến 30.");
            if (n < acc) throw new IllegalStateException("Đã nhận " + acc + " người, không giảm xuống dưới số này được.");
            g.setNeededPlayers(n);
            if (g.getStatus() == PickupGame.Status.FULL && acc < n) g.setStatus(PickupGame.Status.OPEN);
            if (g.getStatus() == PickupGame.Status.OPEN && acc >= n) g.setStatus(PickupGame.Status.FULL);
        }
        if (req.level() != null) g.setLevel(level(req.level()));
        if (req.note() != null) g.setNote(trim(req.note(), 500));
        Booking b = activeBooking(g);
        if (req.pricePerPlayer() != null) {
            double p = price(req.pricePerPlayer(), b != null ? b.getTotalPrice() : MAX_PRICE_NO_BOOKING);
            if (!Objects.equals(p, g.getPricePerPlayer())) changes.add("tiền góp " + Math.round(p) + "đ/người");
            g.setPricePerPlayer(p);
        }
        boolean wantsMove = req.playDate() != null || req.startTime() != null || req.endTime() != null
                || req.venueId() != null || req.area() != null || req.provinceName() != null;
        if (wantsMove) {
            if (b != null) throw new IllegalStateException("Kèo đã chốt sân: muốn đổi giờ/sân hãy hủy lịch sân rồi chốt lịch mới.");
            LocalDate date = req.playDate() != null ? req.playDate() : g.getPlayDate();
            LocalTime start = req.startTime() != null ? time(req.startTime(), "giờ bắt đầu") : g.getStartTime();
            LocalTime end = req.endTime() != null ? time(req.endTime(), "giờ kết thúc") : g.getEndTime();
            boolean moved = !date.equals(g.getPlayDate()) || !start.equals(g.getStartTime()) || !end.equals(g.getEndTime());
            if (moved) {
                checkWhen(date, start, end);
                g.setPlayDate(date);
                g.setStartTime(start);
                g.setEndTime(end);
                changes.add("giờ chơi " + start.format(HM) + "–" + end.format(HM) + " ngày " + date.format(DM));
            }
            if (req.venueId() != null || req.area() != null || req.provinceName() != null) {
                Long before = g.getVenueId();
                applyPlace(g, req.venueId(), g.getSportName(), req.area(), req.provinceName());
                if (!Objects.equals(before, g.getVenueId())) changes.add("địa điểm " + placeLabel(g));
            }
        }
        games.save(g);
        if (!changes.isEmpty()) notifyMembers(g, "Chủ kèo đã cập nhật kèo", "Kèo " + g.getSportName() + " đổi " + String.join(", ", changes) + ".");
        return get(email, g.getId());
    }

    /** Host books the court for a game opened without one ("chốt sân"); the game takes the booking's venue, day and time. */
    @Transactional
    public GameView attach(String email, Long id, Long bookingId) {
        User host = user(email);
        PickupGame g = hostGame(host, id);
        if (g.getStatus() == PickupGame.Status.CANCELLED) throw new IllegalStateException("Kèo đã hủy.");
        if (bookingId == null) throw new IllegalArgumentException("Chọn lịch đặt sân để chốt cho kèo.");
        Booking current = activeBooking(g);
        if (current != null && !current.getId().equals(bookingId)) throw new IllegalStateException("Kèo đã chốt sân " + current.getBookingCode() + ".");
        Booking b = hostBooking(host, bookingId);
        games.findFirstByBookingIdAndStatusIn(b.getId(), ACTIVE)
                .filter(other -> !other.getId().equals(g.getId()))
                .ifPresent(other -> { throw new IllegalStateException("Lịch này đang dùng cho một kèo khác."); });
        Venue venue = venues.findById(b.getVenueId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (g.getSportKey() != null && venue.getSportKey() != null && !g.getSportKey().equals(venue.getSportKey())) {
            throw new IllegalStateException("Sân này là " + venue.getSportName() + ", không khớp môn " + g.getSportName() + " của kèo.");
        }
        boolean moved = !b.getBookingDate().equals(g.getPlayDate()) || !b.getStartTime().equals(g.getStartTime());
        applyBooking(g, b, venue);
        games.save(g);
        notifyMembers(g, "Kèo đã chốt sân ✅", "Chủ kèo đã đặt " + venue.getName() + " lúc " + g.getStartTime().format(HM) + " ngày "
                + g.getPlayDate().format(DM) + (moved ? " (giờ chơi đã thay đổi, kiểm tra lại nhé)." : "."));
        return get(email, g.getId());
    }

    /** Host answers a join request. Accepting fills spots; when none are left the game shows as full. */
    @Transactional
    public GameView decide(String email, Long memberId, boolean accept) {
        User host = user(email);
        PickupMember m = members.findById(memberId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu tham gia."));
        PickupGame g = game(m.getGameId());
        if (!g.getHostId().equals(host.getId())) throw new SecurityException("Chỉ chủ kèo mới duyệt người tham gia.");
        if (m.getStatus() != PickupMember.Status.PENDING) throw new IllegalStateException("Yêu cầu này đã được xử lý.");
        if (g.getStatus() == PickupGame.Status.CANCELLED) throw new IllegalStateException("Kèo đã hủy.");
        String where = placeLabel(g) + " " + g.getStartTime().format(HM) + " ngày " + g.getPlayDate().format(DM);
        if (accept) {
            int left = g.getNeededPlayers() - accepted(g.getId());
            if (m.getPlayers() > left) throw new IllegalStateException(left <= 0 ? "Kèo đã đủ người." : "Kèo chỉ còn " + left + " chỗ.");
            m.setStatus(PickupMember.Status.ACCEPTED);
            m.setDecidedAt(LocalDateTime.now());
            members.save(m);
            if (accepted(g.getId()) >= g.getNeededPlayers() && g.getStatus() == PickupGame.Status.OPEN) {
                g.setStatus(PickupGame.Status.FULL);
                games.save(g);
                if (activeBooking(g) == null) notifications.notifyUser(g.getHostId(), "Kèo đã đủ người — chốt sân thôi!",
                        "Kèo " + g.getSportName() + " ngày " + g.getPlayDate().format(DM) + " đã đủ người. Đặt sân rồi bấm \"Chốt sân\" để mọi người yên tâm.", "PICKUP");
            }
            notifications.notifyUser(m.getUserId(), "Chủ kèo đã nhận bạn 🎉",
                    "Bạn đã vào kèo tại " + where + ". Liên hệ chủ kèo " + host.getFullName()
                            + (host.getPhone() == null ? "" : " — " + host.getPhone()) + ".", "PICKUP");
        } else {
            m.setStatus(PickupMember.Status.REJECTED);
            m.setDecidedAt(LocalDateTime.now());
            members.save(m);
            notifications.notifyUser(m.getUserId(), "Kèo chưa nhận thêm người", "Chủ kèo tại " + where + " chưa nhận yêu cầu của bạn. Thử kèo khác nhé!", "PICKUP");
        }
        return get(email, g.getId());
    }

    /** Host: OPEN (accept requests), CLOSED (stop taking requests) or CANCELLED (call the game off). */
    @Transactional
    public GameView setStatus(String email, Long id, String status) {
        User host = user(email);
        PickupGame g = hostGame(host, id);
        if (g.getStatus() == PickupGame.Status.CANCELLED) throw new IllegalStateException("Kèo đã hủy.");
        PickupGame.Status next;
        try {
            next = PickupGame.Status.valueOf(status == null ? "" : status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Trạng thái kèo không hợp lệ.");
        }
        if (next == PickupGame.Status.FULL) throw new IllegalArgumentException("Kèo tự chuyển sang đủ người khi duyệt đủ chỗ.");
        if (next == PickupGame.Status.CANCELLED && accepted(g.getId()) > 0 && tooLate(g)) {
            throw new IllegalStateException("Kèo bắt đầu trong vòng " + cancelBeforeHours + " tiếng và đã có người nhận lời, không thể hủy kèo. Hãy nhắn mọi người trong kèo.");
        }
        if (next == PickupGame.Status.OPEN && accepted(g.getId()) >= g.getNeededPlayers()) next = PickupGame.Status.FULL;
        g.setStatus(next);
        games.save(g);
        if (next == PickupGame.Status.CANCELLED) notifyMembers(g, "Kèo đã bị hủy", "Chủ kèo đã hủy kèo ngày " + g.getPlayDate().format(DM) + " lúc " + g.getStartTime().format(HM) + ".");
        return get(email, g.getId());
    }

    /* ------------------------------------------------------------------ player actions */

    @Transactional
    public GameView join(String email, Long id, JoinRequest req) {
        User me = user(email);
        PickupGame g = game(id);
        if (g.getHostId().equals(me.getId())) throw new IllegalStateException("Bạn là chủ kèo này.");
        if (g.getStatus() != PickupGame.Status.OPEN) throw new IllegalStateException(g.getStatus() == PickupGame.Status.FULL ? "Kèo đã đủ người." : "Kèo không còn nhận người.");
        if (!LocalDateTime.of(g.getPlayDate(), g.getStartTime()).isAfter(LocalDateTime.now())) throw new IllegalStateException("Kèo đã bắt đầu.");
        if (members.findFirstByGameIdAndUserIdAndStatusIn(g.getId(), me.getId(), LIVE).isPresent()) throw new IllegalStateException("Bạn đã gửi yêu cầu vào kèo này.");
        int players = req == null || req.players() == null ? 1 : req.players();
        int left = g.getNeededPlayers() - accepted(g.getId());
        if (players < 1 || players > 10) throw new IllegalArgumentException("Số người đi cùng không hợp lệ.");
        if (players > left) throw new IllegalStateException("Kèo chỉ còn " + left + " chỗ.");
        PickupMember m = new PickupMember();
        m.setGameId(g.getId());
        m.setUserId(me.getId());
        m.setPlayers(players);
        m.setMessage(trim(req == null ? null : req.message(), 200));
        members.save(m);
        notifications.notifyUser(g.getHostId(), "Có người xin vào kèo",
                me.getFullName() + (players > 1 ? " (+" + (players - 1) + " người)" : "") + " muốn vào kèo ngày " + g.getPlayDate().format(DM)
                        + " lúc " + g.getStartTime().format(HM) + (m.getMessage() != null ? ": \"" + m.getMessage() + "\"" : "") + ". Duyệt trong mục Ghép kèo.", "PICKUP");
        return get(email, g.getId());
    }

    @Transactional
    public GameView leave(String email, Long id) {
        User me = user(email);
        PickupGame g = game(id);
        PickupMember m = members.findFirstByGameIdAndUserIdAndStatusIn(g.getId(), me.getId(), LIVE)
                .orElseThrow(() -> new IllegalStateException("Bạn chưa tham gia kèo này."));
        boolean wasAccepted = m.getStatus() == PickupMember.Status.ACCEPTED;
        // A request still waiting can be withdrawn any time; a confirmed player cannot drop out at the last minute.
        if (wasAccepted && tooLate(g)) {
            throw new IllegalStateException("Kèo bắt đầu trong vòng " + cancelBeforeHours + " tiếng nên không thể rời kèo. Vui lòng nhắn chủ kèo.");
        }
        m.setStatus(PickupMember.Status.LEFT);
        m.setDecidedAt(LocalDateTime.now());
        members.save(m);
        if (wasAccepted && g.getStatus() == PickupGame.Status.FULL) {
            g.setStatus(PickupGame.Status.OPEN);
            games.save(g);
        }
        if (wasAccepted) notifications.notifyUser(g.getHostId(), "Có người rời kèo",
                me.getFullName() + " đã rời kèo ngày " + g.getPlayDate().format(DM) + ". Kèo mở lại để tìm người.", "PICKUP");
        return get(email, g.getId());
    }

    /** The booking behind a game was cancelled: the game goes back to "chưa có sân"; the host can book again or call it off. */
    @EventListener
    @Transactional
    public void onBookingCancelled(BookingService.BookingCancelled event) {
        for (PickupGame g : games.findByBookingId(event.bookingId())) {
            if (g.getStatus() == PickupGame.Status.CANCELLED) continue;
            g.setBookingId(null);
            games.save(g);
            String when = g.getPlayDate().format(DM) + " lúc " + g.getStartTime().format(HM);
            notifyMembers(g, "Lịch sân của kèo đã bị hủy", "Kèo ngày " + when + " tạm thời chưa có sân. Chủ kèo sẽ đặt sân khác hoặc báo hủy kèo.");
            notifications.notifyUser(g.getHostId(), "Kèo của bạn đang không có sân",
                    "Lịch sân của kèo ngày " + when + " đã hủy. Đặt sân khác rồi bấm \"Chốt sân\", hoặc hủy kèo để báo mọi người.", "PICKUP");
        }
    }

    /* ------------------------------------------------------------------ helpers */

    private Booking hostBooking(User host, Long bookingId) {
        Booking b = bookings.findById(bookingId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        if (!b.getUserId().equals(host.getId())) throw new SecurityException("Bạn chỉ dùng được lịch đặt của chính mình.");
        if (b.getStatus() != BookingStatus.CONFIRMED && b.getStatus() != BookingStatus.PENDING) throw new IllegalStateException("Lịch này đã hủy hoặc đã kết thúc.");
        LocalDateTime start = LocalDateTime.of(b.getBookingDate(), b.getStartTime());
        if (!start.isAfter(LocalDateTime.now().plusMinutes(30))) throw new IllegalStateException("Lịch sắp bắt đầu, không kịp ghép kèo nữa.");
        return b;
    }

    private PickupGame hostGame(User host, Long id) {
        PickupGame g = game(id);
        if (!g.getHostId().equals(host.getId())) throw new SecurityException("Chỉ chủ kèo mới thực hiện được thao tác này.");
        return g;
    }

    private static void applyBooking(PickupGame g, Booking b, Venue venue) {
        g.setBookingId(b.getId());
        g.setVenueId(venue.getId());
        g.setSportKey(venue.getSportKey());
        g.setSportName(venue.getSportName());
        g.setProvinceName(venue.getProvinceName());
        g.setArea(null);
        g.setPlayDate(b.getBookingDate());
        g.setStartTime(b.getStartTime());
        g.setEndTime(b.getEndTime());
    }

    /** The venue the host wants, or an area when they have not picked one; the sport comes from the venue when given. */
    private void applyPlace(PickupGame g, Long venueId, String sportName, String area, String provinceName) {
        if (venueId != null) {
            Venue v = venues.findById(venueId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
            if (v.getStatus() != VenueStatus.APPROVED || !v.isActive()) throw new IllegalStateException("Sân này hiện không nhận khách.");
            g.setVenueId(v.getId());
            g.setSportKey(v.getSportKey());
            g.setSportName(v.getSportName());
            g.setProvinceName(v.getProvinceName());
            g.setArea(null);
            return;
        }
        String sport = trim(sportName, 100);
        if (sport == null) throw new IllegalArgumentException("Chọn môn thể thao của kèo.");
        String a = trim(area, 150), p = trim(provinceName, 100);
        if (a == null && p == null) throw new IllegalArgumentException("Chọn sân muốn chơi hoặc khu vực để mọi người biết chỗ.");
        g.setVenueId(null);
        g.setSportName(sport);
        g.setSportKey(SportKeys.of(sport));
        g.setArea(a);
        g.setProvinceName(p);
    }

    private static void checkWhen(LocalDate date, LocalTime start, LocalTime end) {
        if (date == null) throw new IllegalArgumentException("Chọn ngày chơi.");
        if (!end.isAfter(start)) throw new IllegalArgumentException("Giờ kết thúc phải sau giờ bắt đầu.");
        if (java.time.Duration.between(start, end).toMinutes() < 30) throw new IllegalArgumentException("Kèo cần ít nhất 30 phút.");
        LocalDateTime begin = LocalDateTime.of(date, start);
        if (!begin.isAfter(LocalDateTime.now().plusMinutes(30))) throw new IllegalArgumentException("Giờ chơi phải sau thời điểm hiện tại ít nhất 30 phút.");
        if (date.isAfter(LocalDate.now().plusDays(MAX_DAYS_AHEAD))) throw new IllegalArgumentException("Chỉ cáp kèo trong vòng " + MAX_DAYS_AHEAD + " ngày tới.");
    }

    private static LocalTime time(String v, String label) {
        if (v == null || v.isBlank()) throw new IllegalArgumentException("Chọn " + label + ".");
        try {
            return LocalTime.parse(v.trim().length() == 5 ? v.trim() : v.trim().substring(0, 5));
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Giờ không hợp lệ: " + v);
        }
    }

    private static String level(String v) {
        return v != null && LEVELS.contains(v.trim()) ? v.trim() : LEVELS.get(0);
    }

    private static double price(Double v, double max) {
        double p = v == null ? 0 : Math.round(v / 1000.0) * 1000.0;
        if (p < 0 || p > max) throw new IllegalArgumentException("Tiền góp mỗi người không hợp lệ.");
        return p;
    }

    /** The attached booking while it is still on, otherwise null. */
    private Booking activeBooking(PickupGame g) {
        if (g.getBookingId() == null) return null;
        return bookings.findById(g.getBookingId())
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED || b.getStatus() == BookingStatus.PENDING || b.getStatus() == BookingStatus.COMPLETED)
                .orElse(null);
    }

    private String placeLabel(PickupGame g) {
        if (g.getVenueId() != null) return venues.findById(g.getVenueId()).map(Venue::getName).orElse("sân");
        return g.getArea() != null ? g.getArea() : g.getProvinceName() != null ? g.getProvinceName() : "khu vực đã hẹn";
    }

    private void notifyMembers(PickupGame g, String title, String message) {
        members.findByGameIdOrderByCreatedAtAsc(g.getId()).stream()
                .filter(m -> LIVE.contains(m.getStatus()))
                .forEach(m -> notifications.notifyUser(m.getUserId(), title, message, "PICKUP"));
    }

    private int accepted(Long gameId) {
        return members.findByGameIdOrderByCreatedAtAsc(gameId).stream()
                .filter(m -> m.getStatus() == PickupMember.Status.ACCEPTED).mapToInt(PickupMember::getPlayers).sum();
    }

    private List<GameView> views(List<PickupGame> list, Map<Long, Venue> venueMap, User viewer, Double lat, Double lng) {
        if (list.isEmpty()) return List.of();
        Map<Long, List<PickupMember>> byGame = members.findByGameIdIn(list.stream().map(PickupGame::getId).toList()).stream()
                .collect(Collectors.groupingBy(PickupMember::getGameId));
        Set<Long> userIds = new HashSet<>();
        list.forEach(g -> userIds.add(g.getHostId()));
        byGame.values().forEach(ms -> ms.forEach(m -> userIds.add(m.getUserId())));
        Map<Long, User> people = users.findAllById(userIds).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Map<Long, Booking> bookingMap = bookings.findAllById(list.stream().map(PickupGame::getBookingId).filter(Objects::nonNull).toList()).stream()
                .collect(Collectors.toMap(Booking::getId, Function.identity()));

        List<GameView> out = new ArrayList<>();
        for (PickupGame g : list) {
            Venue v = g.getVenueId() == null ? null : venueMap.get(g.getVenueId());
            Booking b = g.getBookingId() == null ? null : bookingMap.get(g.getBookingId());
            boolean hasCourt = b != null && b.getStatus() != BookingStatus.CANCELLED;
            List<PickupMember> ms = byGame.getOrDefault(g.getId(), List.of());
            boolean isHost = viewer != null && viewer.getId().equals(g.getHostId());
            PickupMember mine = viewer == null ? null : ms.stream()
                    .filter(m -> m.getUserId().equals(viewer.getId()))
                    .max(Comparator.comparing(PickupMember::getCreatedAt)).orElse(null);
            boolean insider = isHost || (mine != null && mine.getStatus() == PickupMember.Status.ACCEPTED);
            int acc = ms.stream().filter(m -> m.getStatus() == PickupMember.Status.ACCEPTED).mapToInt(PickupMember::getPlayers).sum();
            int pending = (int) ms.stream().filter(m -> m.getStatus() == PickupMember.Status.PENDING).count();
            User host = people.get(g.getHostId());
            // The host sees every request; accepted players see the other accepted players. Phones only for accepted ones.
            List<MemberView> visible = !insider ? List.of() : ms.stream()
                    .filter(m -> isHost || m.getStatus() == PickupMember.Status.ACCEPTED)
                    .map(m -> {
                        User u = people.get(m.getUserId());
                        boolean showPhone = m.getStatus() == PickupMember.Status.ACCEPTED;
                        return new MemberView(m.getId(), m.getUserId(), u == null ? "Người chơi" : u.getFullName(),
                                showPhone && u != null ? u.getPhone() : null, m.getPlayers(), m.getMessage(), m.getStatus(), m.getCreatedAt());
                    }).toList();
            Double dist = lat != null && lng != null && v != null && v.getLatitude() != null && v.getLongitude() != null
                    ? Math.round(km(lat, lng, v.getLatitude(), v.getLongitude()) * 10) / 10.0 : null;
            String court = v != null && hasCourt && v.courtList().size() > 1 ? v.courtName(b.getCourtNo()) : null;
            String sportName = g.getSportName() != null ? g.getSportName() : v != null ? v.getSportName() : null;
            String province = v != null ? v.getProvinceName() : g.getProvinceName();
            out.add(new GameView(g.getId(), hasCourt ? g.getBookingId() : null, isHost && hasCourt ? b.getBookingCode() : null, g.getVenueId(),
                    v == null ? null : v.getName(), v == null ? null : v.getAddress(), province,
                    v == null ? null : v.getLatitude(), v == null ? null : v.getLongitude(), court,
                    g.getSportKey(), sportName, g.getPlayDate(), g.getStartTime(), g.getEndTime(),
                    g.getStartTime().format(HM) + " - " + g.getEndTime().format(HM),
                    g.getHostId(), host == null ? "Người chơi" : host.getFullName(), insider && host != null ? host.getPhone() : null,
                    g.getNeededPlayers(), acc, Math.max(0, g.getNeededPlayers() - acc), isHost ? pending : 0,
                    g.getLevel(), g.getPricePerPlayer(), g.getNote(), g.getStatus(), isHost,
                    mine == null ? null : mine.getStatus(), mine == null ? null : mine.getId(), dist, visible, g.getCreatedAt(),
                    hasCourt, hasCourt ? b.getStatus().name() : null, g.getArea()));
        }
        return out;
    }

    private Map<Long, Venue> venueMap(Collection<PickupGame> list) {
        return venues.findAllById(list.stream().map(PickupGame::getVenueId).filter(Objects::nonNull).distinct().toList()).stream()
                .collect(Collectors.toMap(Venue::getId, Function.identity()));
    }

    private PickupGame game(Long id) {
        return games.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kèo."));
    }

    private User user(String email) {
        if (email == null || email.isBlank()) throw new SecurityException("Bạn cần đăng nhập.");
        return users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    private User viewerOrNull(String email) {
        return email == null || email.isBlank() ? null : users.findByEmailIgnoreCase(email.trim()).orElse(null);
    }

    private static String trim(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String t = v.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }

    private static String norm(String v) {
        if (v == null) return "";
        return java.text.Normalizer.normalize(v, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "").replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT).trim();
    }

    private static double km(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
