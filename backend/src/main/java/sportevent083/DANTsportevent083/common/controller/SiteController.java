package sportevent083.DANTsportevent083.common.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import sportevent083.DANTsportevent083.auth.service.GoogleAuthService;
import sportevent083.DANTsportevent083.common.service.MailService;
import sportevent083.DANTsportevent083.payment.service.VietQr;

import java.util.List;

/**
 * Public settings the pages need before anyone signs in: the platform's contact details (footer, help),
 * whether Google sign-in and e-mail are on, the hold time for deposits, and the bank list for owners.
 */
@RestController
public class SiteController {

    public record Bank(String bin, String name) { }

    public record Site(String hotline, String email, String zalo, String address, String googleClientId,
                       boolean mailEnabled, int holdMinutes, int cancelBeforeHours, List<Bank> banks) { }

    private final GoogleAuthService google;
    private final MailService mail;
    private final String hotline, email, zalo, address;
    private final int holdMinutes, cancelBeforeHours;

    public SiteController(GoogleAuthService google, MailService mail,
                          @Value("${app.contact.hotline:}") String hotline,
                          @Value("${app.contact.email:}") String email,
                          @Value("${app.contact.zalo:}") String zalo,
                          @Value("${app.contact.address:}") String address,
                          @Value("${app.booking.hold-minutes:10}") int holdMinutes,
                          @Value("${app.booking.cancel-before-hours:3}") int cancelBeforeHours) {
        this.google = google;
        this.mail = mail;
        this.hotline = blank(hotline);
        this.email = blank(email);
        this.zalo = blank(zalo);
        this.address = blank(address);
        this.holdMinutes = holdMinutes;
        this.cancelBeforeHours = cancelBeforeHours;
    }

    // CN: Thong tin chung cua trang web (lien he, cau hinh)
    @GetMapping("/api/public/site")
    public Site site() {
        List<Bank> banks = VietQr.BANKS.entrySet().stream().map(e -> new Bank(e.getKey(), e.getValue())).toList();
        return new Site(hotline, email, zalo, address, google.enabled() ? google.clientId() : null,
                mail.enabled(), holdMinutes, cancelBeforeHours, banks);
    }

    private static String blank(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
