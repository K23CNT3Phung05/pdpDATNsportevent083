package sportevent083.DANTsportevent083.payment.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.payment.dto.PaymentCreateRequest;
import sportevent083.DANTsportevent083.payment.dto.PaymentResponse;
import sportevent083.DANTsportevent083.payment.service.PaymentService;

import java.util.List;

// CN: API thanh toán: lịch sử thanh toán của tôi, cổng VNPay (chỉ chạy khi đã cấu hình)
@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final sportevent083.DANTsportevent083.payment.service.VnPayService vnPayService;

    public PaymentController(PaymentService paymentService,
                             sportevent083.DANTsportevent083.payment.service.VnPayService vnPayService) {
        this.paymentService = paymentService;
        this.vnPayService = vnPayService;
    }

    /* ------------------------------------------------------------------ VNPay */

    /** Whether the web should offer "Pay with VNPay". */
    // CN: Thanh toan VNPay - kiem tra da cau hinh chua
    @GetMapping("/vnpay/status")
    public ResponseEntity<java.util.Map<String, Object>> vnPayStatus() {
        return ResponseEntity.ok(java.util.Map.of("enabled", vnPayService.enabled()));
    }

    /** Customer: signed VNPay URL for what the booking owes now. Body: {"bookingId": 1}. */
    // CN: Thanh toan VNPay - tao link thanh toan
    @PostMapping("/vnpay/create")
    public ResponseEntity<java.util.Map<String, String>> vnPayCreate(Authentication authentication,
                                                                    @RequestBody java.util.Map<String, Long> body,
                                                                    jakarta.servlet.http.HttpServletRequest request) {
        String email = requireAuthenticatedUser(authentication);
        Long bookingId = body == null ? null : body.get("bookingId");
        if (bookingId == null) throw new IllegalArgumentException("Thiếu lịch đặt cần thanh toán.");
        String forwarded = request.getHeader("X-Forwarded-For");
        String ip = forwarded != null && !forwarded.isBlank() ? forwarded.split(",")[0].trim() : request.getRemoteAddr();
        return ResponseEntity.ok(java.util.Map.of("payUrl", vnPayService.createPaymentUrl(bookingId, email, ip)));
    }

    /** Browser comes back from VNPay: the web passes the query string on to be checked and recorded. */
    // CN: Thanh toan VNPay - nhan ket qua khi khach quay lai
    @GetMapping("/vnpay/return")
    public ResponseEntity<sportevent083.DANTsportevent083.payment.service.VnPayService.Outcome> vnPayReturn(
            @RequestParam java.util.Map<String, String> params) {
        try {
            return ResponseEntity.ok(vnPayService.handleCallback(params));
        } catch (IllegalStateException | IllegalArgumentException e) {
            return ResponseEntity.ok(new sportevent083.DANTsportevent083.payment.service.VnPayService.Outcome(
                    true, false, false, null, null, 0, "04", e.getMessage()));
        }
    }

    /** VNPay server-to-server notification. Answers in VNPay's format: RspCode 00 = recorded or already recorded. */
    // CN: Thanh toan VNPay - IPN VNPay goi ve xac nhan
    @GetMapping("/vnpay/ipn")
    public ResponseEntity<java.util.Map<String, String>> vnPayIpn(@RequestParam java.util.Map<String, String> params) {
        try {
            var r = vnPayService.handleCallback(params);
            if (!r.validSignature()) return ResponseEntity.ok(java.util.Map.of("RspCode", "97", "Message", "Invalid signature"));
            if (r.bookingId() == null) return ResponseEntity.ok(java.util.Map.of("RspCode", "01", "Message", "Order not found"));
            if (r.paid() && !r.applied()) return ResponseEntity.ok(java.util.Map.of("RspCode", "02", "Message", "Order already confirmed"));
            return ResponseEntity.ok(java.util.Map.of("RspCode", "00", "Message", "Confirm Success"));
        } catch (IllegalStateException e) {
            return ResponseEntity.ok(java.util.Map.of("RspCode", "04", "Message", "Invalid amount"));
        } catch (Exception e) {
            return ResponseEntity.ok(java.util.Map.of("RspCode", "99", "Message", "Unknown error"));
        }
    }

    // CN: Ghi nhan thanh toan
    @PostMapping
    public ResponseEntity<PaymentResponse> createPayment(
            Authentication authentication,
            @Valid @RequestBody PaymentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        PaymentResponse response = paymentService.createPayment(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Lich su thanh toan cua toi
    @GetMapping("/my-payments")
    public ResponseEntity<List<PaymentResponse>> getMyPayments(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<PaymentResponse> payments = paymentService.getMyPayments(email);
        return ResponseEntity.ok(payments);
    }

    // CN: Chi tiet mot thanh toan
    @GetMapping("/{id}")
    public ResponseEntity<PaymentResponse> getPaymentById(Authentication authentication, @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        PaymentResponse response = paymentService.getPaymentById(id, email);
        return ResponseEntity.ok(response);
    }

    private String requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        }
        return authentication.getName().trim();
    }
}
