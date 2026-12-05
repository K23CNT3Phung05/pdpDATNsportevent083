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
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping
    public ResponseEntity<PaymentResponse> createPayment(
            Authentication authentication,
            @Valid @RequestBody PaymentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        PaymentResponse response = paymentService.createPayment(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my-payments")
    public ResponseEntity<List<PaymentResponse>> getMyPayments(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<PaymentResponse> payments = paymentService.getMyPayments(email);
        return ResponseEntity.ok(payments);
    }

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
