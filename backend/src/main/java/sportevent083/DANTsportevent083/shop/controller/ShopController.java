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
import sportevent083.DANTsportevent083.shop.service.ShippingCalculator;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.util.List;
import java.util.Map;

// CN: API cửa hàng: sản phẩm, đặt hàng, báo giá ship theo khoảng cách, đơn của khách và của chủ sân
@RestController
@RequestMapping("/api/shop")
public class ShopController {

    private final ShopService shopService;

    public ShopController(ShopService shopService) {
        this.shopService = shopService;
    }

    // CN: Cua hang - danh sach san pham
    @GetMapping("/products")
    public ResponseEntity<List<ProductResponse>> getAllProducts() {
        return ResponseEntity.ok(shopService.getAllProducts());
    }

    // CN: Admin - nhac nho chu shop ve mat hang (admin chi quan ly, khong ban hang)
    @PostMapping("/products/{id}/warn")
    public ResponseEntity<Map<String, String>> warnProduct(@PathVariable Long id, @RequestBody Map<String, String> body) {
        shopService.adminWarnProduct(id, body.get("reason"));
        return ResponseEntity.ok(Map.of("message", "Đã gửi nhắc nhở cho chủ shop."));
    }

    // CN: Admin - go mat hang vi pham, bao ly do cho chu shop
    @DeleteMapping("/products/{id}")
    public ResponseEntity<Map<String, String>> deleteProduct(@PathVariable Long id, @RequestParam(required = false) String reason) {
        shopService.adminRemoveProduct(id, reason);
        return ResponseEntity.ok(Map.of("message", "Đã gỡ mặt hàng và báo cho chủ shop."));
    }

    // CN: Chu san - san pham quay hang cua toi
    @GetMapping("/owner/products")
    public ResponseEntity<List<ProductResponse>> getOwnerProducts(Authentication authentication) {
        return ResponseEntity.ok(shopService.getOwnerProducts(requireAuthenticatedUser(authentication)));
    }

    // CN: Chu san - them mat hang quay
    @PostMapping("/owner/products")
    public ResponseEntity<ProductResponse> createOwnerProduct(Authentication authentication, @Valid @RequestBody ProductCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(shopService.createOwnerProduct(requireAuthenticatedUser(authentication), request));
    }

    // CN: Chu san - sua mat hang quay
    @PutMapping("/owner/products/{id}")
    public ResponseEntity<ProductResponse> updateOwnerProduct(Authentication authentication, @PathVariable Long id, @Valid @RequestBody ProductCreateRequest request) {
        return ResponseEntity.ok(shopService.updateOwnerProduct(requireAuthenticatedUser(authentication), id, request));
    }

    /** Stock slip: {"type":"IN|OUT|ADJUST","quantity":10,"note":"..."}. */
    // CN: Chu san - nhap/xuat kho
    @PostMapping("/owner/products/{id}/stock")
    public ResponseEntity<ProductResponse> addStockSlip(Authentication authentication, @PathVariable Long id,
                                                        @RequestBody ShopService.StockSlipRequest request) {
        return ResponseEntity.ok(shopService.addStockSlip(requireAuthenticatedUser(authentication), id, request));
    }

    /** Stock slip lines, newest first; ?productId= narrows to one product. */
    // CN: Chu san - lich su nhap xuat kho
    @GetMapping("/owner/stock-movements")
    public ResponseEntity<List<ShopService.StockLine>> getStockLines(Authentication authentication,
                                                                     @RequestParam(required = false) Long productId) {
        return ResponseEntity.ok(shopService.getStockLines(requireAuthenticatedUser(authentication), productId));
    }

    // CN: Chu san - xoa mat hang
    @DeleteMapping("/owner/products/{id}")
    public ResponseEntity<Map<String, String>> deleteOwnerProduct(Authentication authentication, @PathVariable Long id) {
        shopService.deleteOwnerProduct(requireAuthenticatedUser(authentication), id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa sản phẩm."));
    }

    // CN: Chu san - don quay cua khach
    @GetMapping("/owner/orders")
    public ResponseEntity<List<OrderResponse>> getOwnerOrders(Authentication authentication) {
        return ResponseEntity.ok(shopService.getOwnerOrders(requireAuthenticatedUser(authentication)));
    }

    // CN: Chu san - doi trang thai don quay
    @PutMapping("/owner/orders/{id}/status")
    public ResponseEntity<OrderResponse> updateOwnerOrderStatus(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> payload) {
        OrderStatus status = OrderStatus.valueOf(payload.getOrDefault("status", "PENDING").trim().toUpperCase());
        return ResponseEntity.ok(shopService.updateOwnerOrderStatus(requireAuthenticatedUser(authentication), id, status,
                payload.get("carrier"), payload.get("trackingCode"), payload.get("reason")));
    }

    // CN: Chu san - danh dau don da thu tien
    @PutMapping("/owner/orders/{id}/payment")
    public ResponseEntity<OrderResponse> updateOwnerOrderPayment(Authentication authentication, @PathVariable Long id, @RequestBody Map<String, String> payload) {
        PaymentStatus status = PaymentStatus.valueOf(payload.getOrDefault("paymentStatus", "PENDING").trim().toUpperCase());
        return ResponseEntity.ok(shopService.updateOrderPaymentStatus(requireAuthenticatedUser(authentication), id, status));
    }

    // CN: Dat hang (khach mua san pham)
    @PostMapping("/orders")
    public ResponseEntity<OrderResponse> createOrder(
            Authentication authentication,
            @Valid @RequestBody OrderCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        OrderResponse response = shopService.createOrder(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Cach thanh toan nguoi ban nhan (co nhan chuyen khoan khong)
    @GetMapping("/products/{id}/payment")
    public ResponseEntity<Map<String, Boolean>> paymentOptions(@PathVariable Long id) {
        return ResponseEntity.ok(Map.of("cash", true, "transfer", shopService.acceptsTransfer(id)));
    }

    // CN: Khach bao da chuyen khoan don hang
    @PostMapping("/orders/{id}/transfer-claim")
    public ResponseEntity<sportevent083.DANTsportevent083.payment.dto.TransferInfo> claimOrderTransfer(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(shopService.claimOrderTransfer(requireAuthenticatedUser(authentication), id));
    }

    // CN: Ma VietQR chuyen khoan cho don hang
    @GetMapping("/orders/{id}/transfer")
    public ResponseEntity<sportevent083.DANTsportevent083.payment.dto.TransferInfo> orderTransfer(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(shopService.orderTransfer(requireAuthenticatedUser(authentication), id));
    }

    // CN: Don hang cua toi
    @GetMapping("/my-orders")
    public ResponseEntity<List<OrderResponse>> getMyOrders(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<OrderResponse> orders = shopService.getMyOrders(email);
        return ResponseEntity.ok(orders);
    }

    // CN: Khach xac nhan da nhan hang
    @PutMapping("/orders/{id}/received")
    public ResponseEntity<OrderResponse> confirmReceived(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(shopService.confirmCustomerReceived(requireAuthenticatedUser(authentication), id));
    }

    // CN: Khach tu huy don giao tan nha khi shop chua gui hang
    @PutMapping("/orders/{id}/cancel")
    public ResponseEntity<OrderResponse> cancelOrder(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(shopService.cancelByCustomer(requireAuthenticatedUser(authentication), id));
    }

    // CN: Bao gia phi giao theo khoang cach tu shop toi vi tri khach ghim
    @GetMapping("/products/{id}/shipping-quote")
    public ResponseEntity<ShippingCalculator.Quote> shippingQuote(@PathVariable Long id, @RequestParam Double lat, @RequestParam Double lng,
                                                                  @RequestParam(required = false) Integer quantity) {
        return ResponseEntity.ok(shopService.quoteShipping(id, lat, lng, quantity));
    }

    // CN: Admin - tat ca don hang
    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> getAllOrders() {
        return ResponseEntity.ok(shopService.getAllOrders());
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
