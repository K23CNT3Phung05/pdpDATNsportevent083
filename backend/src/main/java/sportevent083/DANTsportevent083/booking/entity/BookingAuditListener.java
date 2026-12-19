package sportevent083.DANTsportevent083.booking.entity;

import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PostUpdate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Writes the booking history ({@link BookingLog}) for every change of a booking, wherever in the code it happens:
 * creation, status, payment, money received, price, court, schedule, note, check-in, transfer claim and refund.
 * The actor is the signed-in user of the request, or "Hệ thống" for scheduled jobs.
 * Rows are inserted with JDBC on the same transaction, so a rolled back change leaves no log behind.
 */
@Component
public class BookingAuditListener {

    private static JdbcTemplate jdbc;

    public BookingAuditListener() { }

    @org.springframework.beans.factory.annotation.Autowired
    void init(JdbcTemplate jdbcTemplate) { jdbc = jdbcTemplate; }

    /** State of the booking as it was read, to compare with at the next update. */
    public record Snapshot(BookingStatus status, PaymentStatus paymentStatus, Double paidAmount, Double totalPrice,
                           Integer courtNo, LocalDate bookingDate, String timeSlot, String note,
                           LocalDateTime checkedInAt, LocalDateTime transferClaimedAt, LocalDateTime refundedAt) {
        static Snapshot of(Booking b) {
            return new Snapshot(b.getStatus(), b.getPaymentStatus(), b.getPaidAmount(), b.getTotalPrice(), b.getCourtNo(),
                    b.getBookingDate(), b.getTimeSlot(), b.getNote(), b.getCheckedInAt(), b.getTransferClaimedAt(), b.getRefundedAt());
        }
    }

    private static final Map<BookingStatus, String> STATUS = Map.of(
            BookingStatus.PENDING, "Chờ xác nhận", BookingStatus.CONFIRMED, "Đã xác nhận",
            BookingStatus.COMPLETED, "Hoàn tất", BookingStatus.CANCELLED, "Đã hủy");
    private static final Map<PaymentStatus, String> PAY = Map.of(
            PaymentStatus.PENDING, "Chưa thanh toán", PaymentStatus.SUCCESS, "Đã thanh toán",
            PaymentStatus.FAILED, "Không thu", PaymentStatus.REFUNDED, "Đã hoàn tiền");

    static String money(Double v) {
        return String.format("%,.0f", v == null ? 0 : v).replace(',', '.') + "đ";
    }

    @PostLoad
    void loaded(Booking b) { b.setAuditSnapshot(Snapshot.of(b)); }

    @PostPersist
    void created(Booking b) {
        String who = Boolean.TRUE.equals(b.getWalkIn()) ? "Chủ sân đặt hộ" : "Đặt online";
        write(b.getId(), "Tạo lịch", who + ": " + b.getTimeSlot() + " ngày " + fmt(b.getBookingDate()) + ", tổng " + money(b.getTotalPrice()));
        b.setAuditSnapshot(Snapshot.of(b));
    }

    @PostUpdate
    void updated(Booking b) {
        Snapshot old = b.getAuditSnapshot();
        if (old == null) { b.setAuditSnapshot(Snapshot.of(b)); return; }
        List<String[]> rows = new ArrayList<>();
        if (old.status() != b.getStatus()) {
            String d = STATUS.getOrDefault(old.status(), String.valueOf(old.status())) + " → " + STATUS.getOrDefault(b.getStatus(), String.valueOf(b.getStatus()));
            if (b.getStatus() == BookingStatus.CANCELLED && b.getCancelReason() != null) d += ". Lý do: " + b.getCancelReason();
            rows.add(new String[]{"Đổi trạng thái", d});
        }
        if (old.paymentStatus() != b.getPaymentStatus()) {
            rows.add(new String[]{"Thanh toán", PAY.getOrDefault(old.paymentStatus(), String.valueOf(old.paymentStatus())) + " → " + PAY.getOrDefault(b.getPaymentStatus(), String.valueOf(b.getPaymentStatus()))});
        }
        double paidBefore = old.paidAmount() == null ? 0 : old.paidAmount();
        double paidNow = b.getPaidAmount() == null ? 0 : b.getPaidAmount();
        if (Math.abs(paidNow - paidBefore) >= 0.5) {
            rows.add(new String[]{"Ghi nhận tiền", "Đã thu " + money(paidBefore) + " → " + money(paidNow)});
        }
        if (!Objects.equals(old.totalPrice(), b.getTotalPrice())) {
            rows.add(new String[]{"Đổi giá", money(old.totalPrice()) + " → " + money(b.getTotalPrice())});
        }
        if (!Objects.equals(old.courtNo(), b.getCourtNo())) {
            rows.add(new String[]{"Đổi sân con", court(old.courtNo()) + " → " + court(b.getCourtNo())});
        }
        if (!Objects.equals(old.bookingDate(), b.getBookingDate()) || !Objects.equals(old.timeSlot(), b.getTimeSlot())) {
            rows.add(new String[]{"Đổi lịch", old.timeSlot() + " " + fmt(old.bookingDate()) + " → " + b.getTimeSlot() + " " + fmt(b.getBookingDate())});
        }
        if (!Objects.equals(blank(old.note()), blank(b.getNote()))) {
            rows.add(new String[]{"Sửa ghi chú", blank(b.getNote()) == null ? "Xóa ghi chú" : cut(b.getNote(), 200)});
        }
        if (old.checkedInAt() == null && b.getCheckedInAt() != null) rows.add(new String[]{"Check-in", "Khách đã tới sân"});
        if (old.transferClaimedAt() == null && b.getTransferClaimedAt() != null) rows.add(new String[]{"Báo chuyển khoản", "Khách báo đã chuyển tiền cọc"});
        if (old.refundedAt() == null && b.getRefundedAt() != null) rows.add(new String[]{"Hoàn tiền", "Đã hoàn " + money(b.getRefundAmount())});
        for (String[] r : rows) write(b.getId(), r[0], r[1]);
        b.setAuditSnapshot(Snapshot.of(b));
    }

    private static String court(Integer no) { return no == null ? "Sân 1" : "Sân " + no; }
    private static String fmt(LocalDate d) { return d == null ? "" : String.format("%02d/%02d/%d", d.getDayOfMonth(), d.getMonthValue(), d.getYear()); }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String cut(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }

    private static void write(Long bookingId, String action, String detail) {
        if (jdbc == null || bookingId == null) return;
        String email = null;
        String name = "Hệ thống";
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getName() != null && auth.getName().contains("@")) {
            email = auth.getName();
            List<String> names = jdbc.queryForList("select full_name from users where lower(email) = lower(?)", String.class, email);
            name = names.isEmpty() ? email : names.get(0);
        }
        jdbc.update("insert into activity_logs (log_type, booking_id, actor_email, actor_name, action, detail, created_at) values ('BOOKING', ?, ?, ?, ?, ?, ?)",
                bookingId, email, cut(name, 120), action, detail == null ? null : cut(detail, 400), Timestamp.valueOf(LocalDateTime.now()));
    }
}
