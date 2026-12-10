package sportevent083.DANTsportevent083.common.service;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.venue.entity.Venue;

import java.time.format.DateTimeFormatter;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Transactional e-mail. Turned on by setting MAIL_HOST (and the account) — see application.properties.
 * Mail is sent on a background thread so a slow SMTP server never delays a booking; failures are only logged.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private static final DateTimeFormatter DMY = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final ObjectProvider<JavaMailSender> sender;
    private final String host;
    private final String from;
    private final String publicUrl;
    private final String hotline;
    private final ExecutorService pool = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "mail-sender");
        t.setDaemon(true);
        return t;
    });

    public MailService(ObjectProvider<JavaMailSender> sender,
                       @Value("${spring.mail.host:}") String host,
                       @Value("${app.mail.from:}") String from,
                       @Value("${spring.mail.username:}") String username,
                       @Value("${app.public-url:http://localhost:5173}") String publicUrl,
                       @Value("${app.contact.hotline:}") String hotline) {
        this.sender = sender;
        this.host = host == null ? "" : host.trim();
        this.from = from != null && !from.isBlank() ? from.trim() : username;
        this.publicUrl = publicUrl.replaceAll("/+$", "");
        this.hotline = hotline;
    }

    public boolean enabled() {
        return !host.isEmpty() && sender.getIfAvailable() != null;
    }

    public void passwordResetCode(String to, String name, String code, int minutes) {
        send(to, "Mã đặt lại mật khẩu SportEvent083: " + code,
                "<p>Chào " + esc(name) + ",</p>"
                        + "<p>Mã xác nhận để đặt lại mật khẩu của bạn là:</p>"
                        + "<p style=\"font-size:28px;font-weight:700;letter-spacing:6px;color:#047857\">" + esc(code) + "</p>"
                        + "<p>Mã có hiệu lực trong " + minutes + " phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>");
    }

    public void bookingConfirmed(Booking b, Venue venue) {
        String to = b.getCustomerEmail();
        if (to == null || to.isBlank()) return;
        String court = venue.courtList().size() > 1 ? " · " + venue.courtName(b.getCourtNo()) : "";
        String paid = b.paidOrZero() > 0 ? "<li>Đã thanh toán: <b>" + money(b.paidOrZero()) + "</b></li>" : "";
        send(to, "Xác nhận đặt sân " + b.getBookingCode() + " — " + venue.getName(),
                "<p>Chào " + esc(b.getCustomerName()) + ",</p>"
                        + "<p>Lịch đặt sân của bạn đã được xác nhận:</p><ul>"
                        + "<li>Sân: <b>" + esc(venue.getName()) + court + "</b></li>"
                        + "<li>Địa chỉ: " + esc(venue.getAddress()) + "</li>"
                        + "<li>Thời gian: <b>" + esc(b.getTimeSlot()) + ", ngày " + b.getBookingDate().format(DMY) + "</b></li>"
                        + "<li>Tổng tiền: <b>" + money(b.getTotalPrice()) + "</b></li>" + paid
                        + "<li>Mã lịch: <b>" + esc(b.getBookingCode()) + "</b> (đưa mã QR trong mục Lịch của tôi khi đến sân)</li></ul>"
                        + "<p><a href=\"" + publicUrl + "/my-bookings\">Xem lịch của tôi</a></p>");
    }

    /** Sends in the background; does nothing (but log) when e-mail is not configured. */
    public void send(String to, String subject, String htmlBody) {
        if (to == null || to.isBlank()) return;
        if (!enabled()) {
            log.debug("E-mail is off (MAIL_HOST empty): '{}' not sent", subject);
            return;
        }
        String html = "<div style=\"font-family:Arial,sans-serif;font-size:15px;color:#0f172a;max-width:560px\">"
                + "<h2 style=\"color:#047857;margin:0 0 12px\">SportEvent083</h2>" + htmlBody
                + "<hr style=\"border:none;border-top:1px solid #e2e8f0;margin:20px 0\">"
                + "<p style=\"font-size:12px;color:#64748b\">Email tự động từ SportEvent083" + (hotline == null || hotline.isBlank() ? "" : " · Hotline " + esc(hotline)) + ".</p></div>";
        pool.submit(() -> {
            try {
                JavaMailSender mail = sender.getObject();
                MimeMessage message = mail.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
                if (from != null && !from.isBlank()) helper.setFrom(from);
                helper.setTo(to.trim());
                helper.setSubject(subject);
                helper.setText(html, true);
                mail.send(message);
            } catch (Exception e) {
                log.warn("Could not send e-mail '{}': {}", subject, e.getMessage());
            }
        });
    }

    private static String esc(String s) {
        return s == null ? "" : HtmlUtils.htmlEscape(s);
    }

    private static String money(Double v) {
        return String.format("%,.0f", v == null ? 0 : v).replace(',', '.') + "đ";
    }
}
