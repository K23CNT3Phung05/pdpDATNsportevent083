package sportevent083.DANTsportevent083.complaint.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.complaint.entity.Complaint;
import sportevent083.DANTsportevent083.complaint.entity.Complaint.Status;
import sportevent083.DANTsportevent083.complaint.entity.Complaint.TargetType;
import sportevent083.DANTsportevent083.complaint.entity.ComplaintMessage;
import sportevent083.DANTsportevent083.complaint.repository.ComplaintMessageRepository;
import sportevent083.DANTsportevent083.complaint.repository.ComplaintRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueReview;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueReviewRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Complaints and violation reports. Anyone signed in files one about a booking, court, tournament, review or
 * order; the partner responsible is informed so they can cooperate; an admin decides and the reporter is told
 * the outcome. Admin decisions are written to the admin log.
 */
@Service
public class ComplaintService {

    public record ComplaintRequest(TargetType targetType, Long targetId, String subject, String content) { }

    public record ComplaintDecision(Status status, String resolution) { }

    public record ComplaintView(Long id, String code, String reporterName, String reporterEmail, TargetType targetType,
                                Long targetId, String targetLabel, String subject, String content, Status status,
                                String resolution, LocalDateTime handledAt, LocalDateTime createdAt,
                                /** Messages in the conversation, and who wrote the last one (REPORTER, PARTNER, ADMIN). */
                                long messageCount, String lastMessageSide, LocalDateTime lastMessageAt) { }

    public record MessageView(Long id, String side, String authorName, String content, boolean mine, LocalDateTime createdAt) { }

    private final ComplaintRepository complaints;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final VenueRepository venues;
    private final TournamentRepository tournaments;
    private final VenueReviewRepository reviews;
    private final OrderRepository orders;
    private final NotificationService notifications;
    private final AdminLogRepository adminLogs;
    private final ComplaintMessageRepository messages;

    public ComplaintService(ComplaintRepository complaints, UserRepository users, BookingRepository bookings,
                            VenueRepository venues, TournamentRepository tournaments, VenueReviewRepository reviews,
                            OrderRepository orders, NotificationService notifications, AdminLogRepository adminLogs,
                            ComplaintMessageRepository messages) {
        this.messages = messages;
        this.complaints = complaints;
        this.users = users;
        this.bookings = bookings;
        this.venues = venues;
        this.tournaments = tournaments;
        this.reviews = reviews;
        this.orders = orders;
        this.notifications = notifications;
        this.adminLogs = adminLogs;
    }

    @Transactional
    public ComplaintView file(String email, ComplaintRequest request) {
        User reporter = user(email);
        if (request == null) throw new IllegalArgumentException("Vui lòng nhập nội dung khiếu nại.");
        String subject = trim(request.subject(), 120);
        String content = trim(request.content(), 2000);
        if (subject == null || subject.length() < 5) throw new IllegalArgumentException("Tiêu đề cần ít nhất 5 ký tự.");
        if (content == null || content.length() < 15) throw new IllegalArgumentException("Vui lòng mô tả vấn đề (ít nhất 15 ký tự).");
        TargetType type = request.targetType() == null ? TargetType.OTHER : request.targetType();

        Complaint c = new Complaint();
        c.setReporterId(reporter.getId());
        c.setTargetType(type);
        c.setSubject(subject);
        c.setContent(content);
        switch (type) {
            case BOOKING -> {
                Booking b = bookings.findById(require(request.targetId())).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt."));
                if (!reporter.getId().equals(b.getUserId())) throw new SecurityException("Bạn chỉ khiếu nại được lịch đặt của mình.");
                Venue v = venues.findById(b.getVenueId()).orElse(null);
                c.setTargetId(b.getId());
                c.setTargetLabel(b.getBookingCode() + (v != null ? " · " + v.getName() : ""));
                c.setResponsibleId(v != null ? v.getOwnerId() : null);
            }
            case VENUE -> {
                Venue v = venues.findById(require(request.targetId())).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
                c.setTargetId(v.getId());
                c.setTargetLabel(v.getName());
                c.setResponsibleId(v.getOwnerId());
            }
            case TOURNAMENT -> {
                Tournament t = tournaments.findById(require(request.targetId())).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu."));
                c.setTargetId(t.getId());
                c.setTargetLabel(t.getName());
                c.setResponsibleId(t.getOrganizerId());
            }
            case REVIEW -> {
                VenueReview r = reviews.findById(require(request.targetId())).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đánh giá."));
                c.setTargetId(r.getId());
                c.setTargetLabel("Đánh giá " + r.getRating() + "★ tại " + venues.findById(r.getVenueId()).map(Venue::getName).orElse("sân"));
            }
            case ORDER -> {
                var o = orders.findById(require(request.targetId())).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
                if (!reporter.getId().equals(o.getUserId())) throw new SecurityException("Bạn chỉ khiếu nại được đơn hàng của mình.");
                c.setTargetId(o.getId());
                c.setTargetLabel("Đơn " + (o.getOrderCode() != null ? o.getOrderCode() : "#" + o.getId()) + " · " + o.getProductName());
                c.setResponsibleId(o.getVenueId() == null ? null : venues.findById(o.getVenueId()).map(Venue::getOwnerId).orElse(null));
            }
            default -> c.setTargetLabel("Vấn đề chung");
        }
        c.setCode(newCode());
        Complaint saved = complaints.save(c);

        users.findByRole(UserRole.ADMIN).forEach(a -> notifications.notifyUser(a.getId(), "Khiếu nại mới " + saved.getCode(),
                saved.getTargetLabel() + ": " + subject, "COMPLAINT"));
        if (saved.getResponsibleId() != null && !saved.getResponsibleId().equals(reporter.getId())) {
            notifications.notifyUser(saved.getResponsibleId(), "Có phản ánh liên quan đến bạn",
                    saved.getTargetLabel() + ": " + subject + ". Quản trị viên đang xem xét.", "COMPLAINT");
        }
        return view(saved, reporter, false);
    }

    public List<ComplaintView> mine(String email) {
        User me = user(email);
        return complaints.findByReporterIdOrderByCreatedAtDesc(me.getId()).stream().map(c -> view(c, me, false)).toList();
    }

    /** Court owners and organizers see complaints about their own courts or tournaments (reporter contact hidden). */
    public List<ComplaintView> aboutMe(String email) {
        User me = user(email);
        return complaints.findByResponsibleIdOrderByCreatedAtDesc(me.getId()).stream()
                .map(c -> view(c, users.findById(c.getReporterId()).orElse(null), false)).toList();
    }

    public List<ComplaintView> all() {
        return complaints.findAllByOrderByCreatedAtDesc().stream()
                .map(c -> view(c, users.findById(c.getReporterId()).orElse(null), true)).toList();
    }

    @Transactional
    public ComplaintView decide(String adminEmail, Long id, ComplaintDecision decision) {
        User admin = user(adminEmail);
        Complaint c = complaints.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khiếu nại."));
        if (decision == null || decision.status() == null || decision.status() == Status.OPEN) {
            throw new IllegalArgumentException("Vui lòng chọn trạng thái xử lý.");
        }
        String resolution = trim(decision.resolution(), 1000);
        boolean closing = decision.status() == Status.RESOLVED || decision.status() == Status.REJECTED;
        if (closing && resolution == null) throw new IllegalArgumentException("Vui lòng ghi kết quả xử lý để gửi cho người khiếu nại.");
        c.setStatus(decision.status());
        if (resolution != null) c.setResolution(resolution);
        c.setHandledAt(LocalDateTime.now());
        Complaint saved = complaints.save(c);

        String label = switch (decision.status()) {
            case IN_PROGRESS -> "đang được xử lý";
            case RESOLVED -> "đã được giải quyết";
            case REJECTED -> "không được chấp nhận";
            default -> "được cập nhật";
        };
        notifications.notifyUser(c.getReporterId(), "Khiếu nại " + c.getCode() + " " + label,
                resolution != null ? resolution : "Quản trị viên đã tiếp nhận và đang xác minh.", "COMPLAINT");
        if (closing && c.getResponsibleId() != null) {
            notifications.notifyUser(c.getResponsibleId(), "Kết quả xử lý phản ánh " + c.getCode(),
                    c.getTargetLabel() + ": " + resolution, "COMPLAINT");
        }
        adminLogs.save(new AdminLog(admin.getId(), "COMPLAINT_" + decision.status().name(),
                c.getCode() + " · " + c.getTargetLabel() + (resolution != null ? " · " + resolution : "")));
        return view(saved, users.findById(c.getReporterId()).orElse(null), true);
    }

    /* ------------------------------------------------------------------ conversation */

    /** The conversation of a case, for the reporter, the partner responsible or an admin. */
    public List<MessageView> messages(String email, Long id) {
        User me = user(email);
        Complaint c = complaints.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khiếu nại."));
        side(c, me);
        List<ComplaintMessage> list = messages.findByComplaintIdOrderByCreatedAtAsc(c.getId());
        java.util.Map<Long, User> people = new java.util.HashMap<>();
        users.findAllById(list.stream().map(ComplaintMessage::getAuthorId).distinct().toList()).forEach(u -> people.put(u.getId(), u));
        return list.stream().map(m -> new MessageView(m.getId(), m.getSide().name(), authorName(m, people.get(m.getAuthorId())),
                m.getContent(), m.getAuthorId().equals(me.getId()), m.getCreatedAt())).toList();
    }

    /**
     * Adds a message. The reporter can add details or answer, the partner can explain their side, the admin can ask
     * either of them. Closed cases take no new messages except from an admin. The other people in the case are told.
     */
    @Transactional
    public List<MessageView> post(String email, Long id, String content) {
        User me = user(email);
        Complaint c = complaints.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khiếu nại."));
        ComplaintMessage.Side side = side(c, me);
        String text = trim(content, 1000);
        if (text == null || text.length() < 2) throw new IllegalArgumentException("Vui lòng nhập nội dung tin nhắn.");
        boolean closed = c.getStatus() == Status.RESOLVED || c.getStatus() == Status.REJECTED;
        if (closed && side != ComplaintMessage.Side.ADMIN) {
            throw new IllegalStateException("Khiếu nại đã đóng. Nếu vấn đề chưa được giải quyết, hãy gửi khiếu nại mới.");
        }
        ComplaintMessage m = new ComplaintMessage();
        m.setComplaintId(c.getId());
        m.setAuthorId(me.getId());
        m.setSide(side);
        m.setContent(text);
        messages.save(m);
        if (side == ComplaintMessage.Side.ADMIN && c.getStatus() == Status.OPEN) {
            c.setStatus(Status.IN_PROGRESS);
            c.setHandledAt(LocalDateTime.now());
            complaints.save(c);
        }

        String preview = text.length() > 140 ? text.substring(0, 140) + "…" : text;
        String title = "Tin nhắn mới về khiếu nại " + c.getCode();
        switch (side) {
            case REPORTER -> {
                users.findByRole(UserRole.ADMIN).forEach(a -> notifications.notifyUser(a.getId(), title, "Người khiếu nại: " + preview, "COMPLAINT"));
                if (c.getResponsibleId() != null) notifications.notifyUser(c.getResponsibleId(), title, "Người phản ánh: " + preview, "COMPLAINT");
            }
            case PARTNER -> {
                users.findByRole(UserRole.ADMIN).forEach(a -> notifications.notifyUser(a.getId(), title, me.getFullName() + " (đối tác): " + preview, "COMPLAINT"));
                notifications.notifyUser(c.getReporterId(), title, "Đối tác phản hồi: " + preview, "COMPLAINT");
            }
            case ADMIN -> {
                notifications.notifyUser(c.getReporterId(), title, "Quản trị viên: " + preview, "COMPLAINT");
                if (c.getResponsibleId() != null) notifications.notifyUser(c.getResponsibleId(), title, "Quản trị viên: " + preview, "COMPLAINT");
            }
        }
        return messages(email, id);
    }

    /** Which side of the case this user is on; anyone else may not read it. */
    private static ComplaintMessage.Side side(Complaint c, User me) {
        if (me.getRole() == UserRole.ADMIN) return ComplaintMessage.Side.ADMIN;
        if (me.getId().equals(c.getReporterId())) return ComplaintMessage.Side.REPORTER;
        if (me.getId().equals(c.getResponsibleId())) return ComplaintMessage.Side.PARTNER;
        throw new SecurityException("Bạn không thuộc khiếu nại này.");
    }

    private static String authorName(ComplaintMessage m, User u) {
        return switch (m.getSide()) {
            case ADMIN -> "Quản trị viên";
            case PARTNER -> u == null ? "Đối tác" : (u.getBusinessName() != null && !u.getBusinessName().isBlank() ? u.getBusinessName() : u.getFullName());
            case REPORTER -> u == null ? "Người khiếu nại" : u.getFullName();
        };
    }

    private ComplaintView view(Complaint c, User reporter, boolean withContact) {
        ComplaintMessage last = messages.findFirstByComplaintIdOrderByCreatedAtDesc(c.getId()).orElse(null);
        return new ComplaintView(c.getId(), c.getCode(), reporter == null ? "Người dùng" : reporter.getFullName(),
                withContact && reporter != null ? reporter.getEmail() : null, c.getTargetType(), c.getTargetId(), c.getTargetLabel(),
                c.getSubject(), c.getContent(), c.getStatus(), c.getResolution(), c.getHandledAt(), c.getCreatedAt(),
                last == null ? 0 : messages.countByComplaintId(c.getId()), last == null ? null : last.getSide().name(),
                last == null ? null : last.getCreatedAt());
    }

    private String newCode() {
        String code;
        do {
            code = "KN" + ThreadLocalRandom.current().nextInt(100000, 999999);
        } while (complaints.existsByCode(code));
        return code;
    }

    private static Long require(Long id) {
        if (id == null) throw new IllegalArgumentException("Thiếu đối tượng bị khiếu nại.");
        return id;
    }

    private User user(String email) {
        if (email == null || email.isBlank()) throw new SecurityException("Bạn cần đăng nhập.");
        return users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    private static String trim(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String t = v.trim();
        return t.length() <= max ? t : t.substring(0, max);
    }
}
