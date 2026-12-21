package sportevent083.DANTsportevent083.payment.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.service.BookingService;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * VNPay payment gateway (API 2.1.0): builds the signed payment URL and verifies what VNPay sends back
 * (browser return and server-to-server IPN). Off until VNPAY_TMN_CODE and VNPAY_HASH_SECRET are configured.
 */
@Service
public class VnPayService {

    private static final DateTimeFormatter TS = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private final BookingService bookingService;

    @Value("${vnpay.tmn-code:}")
    private String tmnCode;
    @Value("${vnpay.hash-secret:}")
    private String hashSecret;
    @Value("${vnpay.pay-url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}")
    private String payUrl;
    @Value("${vnpay.return-url:http://localhost:5173/payment/vnpay-return}")
    private String returnUrl;

    public VnPayService(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    public boolean enabled() {
        return tmnCode != null && !tmnCode.isBlank() && hashSecret != null && !hashSecret.isBlank();
    }

    /** Result of checking a VNPay callback. */
    public record Outcome(boolean validSignature, boolean paid, boolean applied, String bookingCode, Long bookingId,
                          long amount, String responseCode, String message) { }

    /** Signed URL that sends the customer to VNPay to pay what the booking owes now. */
    // CN: Tao link thanh toan VNPay co chu ky HMAC
    public String createPaymentUrl(Long bookingId, String email, String clientIp) {
        if (!enabled()) throw new IllegalStateException("Cổng VNPay chưa được cấu hình.");
        Booking booking = bookingService.requireOnlinePayable(bookingId, email);
        long amount = Math.round(bookingService.onlineDue(booking));
        ZonedDateTime now = ZonedDateTime.now(VN);
        Map<String, String> p = new TreeMap<>();
        p.put("vnp_Version", "2.1.0");
        p.put("vnp_Command", "pay");
        p.put("vnp_TmnCode", tmnCode.trim());
        p.put("vnp_Amount", String.valueOf(amount * 100));
        p.put("vnp_CurrCode", "VND");
        // Booking code + time: a new reference for every attempt, the booking is found again from the prefix.
        p.put("vnp_TxnRef", booking.getBookingCode() + "-" + now.format(DateTimeFormatter.ofPattern("HHmmss")));
        p.put("vnp_OrderInfo", "Thanh toan lich dat san " + booking.getBookingCode());
        p.put("vnp_OrderType", "other");
        p.put("vnp_Locale", "vn");
        p.put("vnp_ReturnUrl", returnUrl);
        p.put("vnp_IpAddr", clientIp == null || clientIp.isBlank() ? "127.0.0.1" : clientIp);
        p.put("vnp_CreateDate", now.format(TS));
        p.put("vnp_ExpireDate", now.plusMinutes(15).format(TS));
        String query = encode(p);
        return payUrl + "?" + query + "&vnp_SecureHash=" + hmacSha512(hashSecret.trim(), query);
    }

    /**
     * Checks a callback from VNPay (same parameters for the browser return and the IPN) and, when it is a valid
     * successful payment, records it on the booking once.
     */
    // CN: Kiem tra chu ky VNPay tra ve va cap nhat thanh toan
    public Outcome handleCallback(Map<String, String> params) {
        if (!enabled()) return new Outcome(false, false, false, null, null, 0, "99", "Cổng VNPay chưa được cấu hình.");
        String given = params.get("vnp_SecureHash");
        Map<String, String> fields = new TreeMap<>(params);
        fields.remove("vnp_SecureHash");
        fields.remove("vnp_SecureHashType");
        fields.entrySet().removeIf(e -> e.getValue() == null || e.getValue().isEmpty() || !e.getKey().startsWith("vnp_"));
        boolean valid = given != null && given.equalsIgnoreCase(hmacSha512(hashSecret.trim(), encode(fields)));
        String ref = params.getOrDefault("vnp_TxnRef", "");
        String code = ref.contains("-") ? ref.substring(0, ref.lastIndexOf('-')) : ref;
        long amount = 0;
        try { amount = Long.parseLong(params.getOrDefault("vnp_Amount", "0")) / 100; } catch (NumberFormatException ignored) { }
        String rsp = params.getOrDefault("vnp_ResponseCode", "");
        if (!valid) return new Outcome(false, false, false, code, null, amount, rsp, "Chữ ký không hợp lệ.");
        boolean paid = "00".equals(rsp) && "00".equals(params.getOrDefault("vnp_TransactionStatus", "00"));
        Booking booking = bookingService.findByCode(code).orElse(null);
        if (booking == null) return new Outcome(true, paid, false, code, null, amount, rsp, "Không tìm thấy lịch đặt.");
        if (!paid) return new Outcome(true, false, false, code, booking.getId(), amount, rsp, "Giao dịch chưa thành công (mã " + rsp + ").");
        boolean applied = bookingService.applyOnlinePayment(booking.getId(), amount, PaymentMethod.VNPAY,
                "VNPAY-" + params.getOrDefault("vnp_TransactionNo", ref));
        return new Outcome(true, true, applied, code, booking.getId(), amount, rsp,
                applied ? "Thanh toán thành công." : "Giao dịch đã được ghi nhận trước đó.");
    }

    /** VNPay's query string: keys sorted, values URL-encoded (spaces as +), the exact text that is signed. */
    static String encode(Map<String, String> sorted) {
        return sorted.entrySet().stream()
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.US_ASCII) + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII))
                .collect(Collectors.joining("&"));
    }

    static String hmacSha512(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Không ký được yêu cầu VNPay.", e);
        }
    }
}
