package sportevent083.DANTsportevent083.payment.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.service.BookingService;
import sportevent083.DANTsportevent083.shop.service.ShopService;

import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Bank notice ("báo có") sent by a bank-statement service such as SePay or Casso when money arrives in the
 * shop's account. The transfer content carries "SE083 <code>", so the matching order or deposit is marked paid
 * without anyone pressing a button. Turned off until BANK_WEBHOOK_KEY is set; the service must send it as
 * "Authorization: Apikey <key>".
 */
@RestController
@RequestMapping("/api/payments/bank-webhook")
public class BankWebhookController {

    private static final Pattern CODE = Pattern.compile("SE083\\s*([A-Z0-9]{6,})", Pattern.CASE_INSENSITIVE);

    private final ShopService shopService;
    private final BookingService bookingService;
    @Value("${bank.webhook-key:}")
    private String key;

    public BankWebhookController(ShopService shopService, BookingService bookingService) {
        this.shopService = shopService;
        this.bookingService = bookingService;
    }

    // CN: Nhan bao co tu ngan hang de tu xac nhan da thanh toan
    @PostMapping
    public ResponseEntity<Map<String, Object>> receive(@RequestHeader(value = "Authorization", required = false) String auth,
                                                       @RequestBody Map<String, Object> body) {
        if (key == null || key.isBlank()) return ResponseEntity.status(404).body(Map.of("success", false, "message", "Chưa bật nhận báo có"));
        String given = auth == null ? "" : auth.replaceFirst("(?i)^(apikey|bearer)\\s+", "").trim();
        if (!java.security.MessageDigest.isEqual(given.getBytes(), key.trim().getBytes())) {
            return ResponseEntity.status(401).body(Map.of("success", false));
        }
        if (!"in".equalsIgnoreCase(String.valueOf(body.getOrDefault("transferType", "in")))) return ResponseEntity.ok(Map.of("success", true, "matched", false));
        String content = String.valueOf(body.getOrDefault("content", body.getOrDefault("description", "")));
        long amount;
        try { amount = Math.round(Double.parseDouble(String.valueOf(body.getOrDefault("transferAmount", body.getOrDefault("amount", "0"))))); }
        catch (NumberFormatException e) { amount = 0; }
        Matcher m = CODE.matcher(content);
        boolean matched = false;
        if (m.find() && amount > 0) {
            String code = m.group(1).toUpperCase();
            matched = code.startsWith("ORD") ? shopService.settleOrderByBank(code, amount) : bookingService.settleBookingByBank(code, amount);
        }
        return ResponseEntity.ok(Map.of("success", true, "matched", matched));
    }
}
