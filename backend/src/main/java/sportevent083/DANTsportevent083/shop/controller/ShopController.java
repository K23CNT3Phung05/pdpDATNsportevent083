package sportevent083.DANTsportevent083.shop.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.shop.dto.OrderCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;
import sportevent083.DANTsportevent083.shop.dto.ProductCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.ProductResponse;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.service.ShopService;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/shop")
public class ShopController {

    private final ShopService shopService;

    public ShopController(ShopService shopService) {
        this.shopService = shopService;
    }

    @GetMapping("/products")
    public ResponseEntity<List<ProductResponse>> getAllProducts() {
        return ResponseEntity.ok(shopService.getAllProducts());
    }

    @PostMapping("/products")
    public ResponseEntity<ProductResponse> createProduct(
            @Valid @RequestBody ProductCreateRequest request) {
        ProductResponse response = shopService.createProduct(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/products/{id}")
    public ResponseEntity<ProductResponse> updateProduct(
            @PathVariable Long id,
            @Valid @RequestBody ProductCreateRequest request) {
        return ResponseEntity.ok(shopService.updateProduct(id, request));
    }

    @DeleteMapping("/products/{id}")
    public ResponseEntity<Map<String, String>> deleteProduct(@PathVariable Long id) {
        shopService.deleteProduct(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sản phẩm thành công."));
    }

    @GetMapping("/owner/products")
    public ResponseEntity<List<ProductResponse>> getOwnerProducts(Authentication authentication) {
        return ResponseEntity.ok(shopService.getOwnerProducts(requireAuthenticatedUser(authentication)));
    }

    @PostMapping("/owner/products")
    public ResponseEntity<ProductResponse> createOwnerProduct(Authentication authentication, @Valid @RequestBody ProductCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(shopService.createOwnerProduct(requireAuthenticatedUser(authentication), request));
    }

    @PutMapping("/owner/products/{id}")
    public ResponseEntity<ProductResponse> updateOwnerProduct(Authentication authentication, @PathVariable Long id, @Valid @RequestBody ProductCreateRequest request) {
        return ResponseEntity.ok(shopService.updateOwnerProduct(requireAuthenticatedUser(authentication), id, request));
    }

    /** Stock slip: {"type":"IN|OUT|ADJUST","quantity":10,"note":"..."}. */
    @PostMapping("/owner/products/{id}/stock")
    public ResponseEntity<ProductResponse> addStockSlip(Authentication authentication, @PathVariable Long id,
                                                        @RequestBody ShopService.StockSlipRequest request) {
        return ResponseEntity.ok(shopService.addStockSlip(requireAuthenticatedUser(authentication), id, request));
    }

    /** Stock slip lines, newest first; ?productId= narrows to one product. */
    @GetMapping("/owner/stock-movements")
    public ResponseEntity<List<ShopService.StockLine>> getStockLines(Authentication authentication,
                                                                     @RequestParam(required = false) Long productId) {
        return ResponseEntity.ok(shopService.getStockLines(requireAuthenticatedUser(authentication), productId));
    }

    @DeleteMapping("/owner/products/{id}")
    public ResponseEntity<Map<String, String>> deleteOwnerProduct(Authentication authentication, @PathVariable Long id) {
        shopService.deleteOwnerProduct(requireAuthenticatedUser(authentication), id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sản phẩm."));
    }

    @GetMapping("/owner/orders")
    public ResponseEntity<List<OrderResponse>> getOwnerOrders(Authentication authentication) {
        return ResponseEntity.ok(shopService.getOwnerOrders(requireAuthenticatedUser(authentication)));
    }

    @PutMapping("/owner/orders/{id}/status")
    public ResponseEntity<OrderResponse> updateOwnerOrderStatus(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> payload) {
        OrderStatus status = OrderStatus.valueOf(payload.getOrDefault("status", "PENDING").trim().toUpperCase());
        return ResponseEntity.ok(shopService.updateOwnerOrderStatus(requireAuthenticatedUser(authentication), id, status));
    }

    @PutMapping("/owner/orders/{id}/payment")
    public ResponseEntity<OrderResponse> updateOwnerOrderPayment(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> payload) {
        PaymentStatus status = PaymentStatus.valueOf(payload.getOrDefault("paymentStatus", "PENDING").trim().toUpperCase());
        return ResponseEntity.ok(shopService.updateOrderPaymentStatus(requireAuthenticatedUser(authentication), id, status));
    }

    @PostMapping("/orders")
    public ResponseEntity<OrderResponse> createOrder(
            Authentication authentication,
            @Valid @RequestBody OrderCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        OrderResponse response = shopService.createOrder(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my-orders")
    public ResponseEntity<List<OrderResponse>> getMyOrders(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<OrderResponse> orders = shopService.getMyOrders(email);
        return ResponseEntity.ok(orders);
    }

    @PutMapping("/orders/{id}/received")
    public ResponseEntity<OrderResponse> confirmReceived(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(shopService.confirmCustomerReceived(requireAuthenticatedUser(authentication), id));
    }

    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> getAllOrders() {
        return ResponseEntity.ok(shopService.getAllOrders());
    }

    @PutMapping("/orders/{id}/status")
    public ResponseEntity<OrderResponse> updateOrderStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload) {
        OrderStatus status = OrderStatus.valueOf(payload.getOrDefault("status", "PENDING").trim().toUpperCase());
        return ResponseEntity.ok(shopService.updateOrderStatus(id, status));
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
