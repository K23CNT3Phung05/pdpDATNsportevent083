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
import sportevent083.DANTsportevent083.shop.service.ShopService;

import java.util.List;

@RestController
@RequestMapping("/api/shop")
@CrossOrigin(origins = "http://localhost:8080")
public class ShopController {

    private final ShopService shopService;

    public ShopController(ShopService shopService) {
        this.shopService = shopService;
    }

    // 1. Lấy danh sách sản phẩm (Công khai)
    @GetMapping("/products")
    public ResponseEntity<List<ProductResponse>> getAllProducts() {
        return ResponseEntity.ok(shopService.getAllProducts());
    }

    // 2. Thêm sản phẩm mới
    @PostMapping("/products")
    public ResponseEntity<ProductResponse> createProduct(
            @Valid @RequestBody ProductCreateRequest request) {
        ProductResponse response = shopService.createProduct(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 3. Đặt mua sản phẩm (Yêu cầu đăng nhập)
    @PostMapping("/orders")
    public ResponseEntity<OrderResponse> createOrder(
            Authentication authentication,
            @Valid @RequestBody OrderCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        OrderResponse response = shopService.createOrder(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 4. Lấy danh sách đơn hàng mua sắm của cá nhân đang đăng nhập
    @GetMapping("/my-orders")
    public ResponseEntity<List<OrderResponse>> getMyOrders(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<OrderResponse> orders = shopService.getMyOrders(email);
        return ResponseEntity.ok(orders);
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