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

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "http://localhost:5173")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    // 1. Tạo giao dịch thanh toán mới
    @PostMapping
    public ResponseEntity<PaymentResponse> createPayment(
            Authentication authentication,
            @Valid @RequestBody PaymentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        PaymentResponse response = paymentService.createPayment(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 2. Lấy danh sách lịch sử giao dịch của user đang đăng nhập
    @GetMapping("/my-payments")
    public ResponseEntity<List<PaymentResponse>> getMyPayments(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<PaymentResponse> payments = paymentService.getMyPayments(email);
        return ResponseEntity.ok(payments);
    }

    // 3. Xem chi tiết giao dịch theo ID
    @GetMapping("/{id}")
    public ResponseEntity<PaymentResponse> getPaymentById(@PathVariable Long id) {
        PaymentResponse response = paymentService.getPaymentById(id);
        return ResponseEntity.ok(response);
    }

    // Hàm tiện ích xác thực người dùng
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