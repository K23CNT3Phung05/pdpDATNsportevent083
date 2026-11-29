package sportevent083.DANTsportevent083.shop.service;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.shop.dto.OrderCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;
import sportevent083.DANTsportevent083.shop.dto.ProductCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.ProductResponse;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ShopService {

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;

    public ShopService(ProductRepository productRepository, OrderRepository orderRepository, UserRepository userRepository) {
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
    }

    // 1. Lấy danh sách toàn bộ sản phẩm
    public List<ProductResponse> getAllProducts() {
        return productRepository.findAll()
                .stream()
                .map(ProductResponse::from)
                .collect(Collectors.toList());
    }

    // 2. Thêm sản phẩm mới (Dành cho Admin/Quản lý)
    @Transactional
    public ProductResponse createProduct(ProductCreateRequest request) {
        Product product = new Product();
        product.setName(request.name().trim());
        product.setDescription(request.description() != null ? request.description().trim() : null);
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl());

        Product savedProduct = productRepository.save(product);
        return ProductResponse.from(savedProduct);
    }

    // 3. Đặt mua sản phẩm (Tạo đơn hàng & trừ tồn kho)
    @Transactional
    public OrderResponse createOrder(String userEmail, OrderCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + request.productId()));

        if (product.getStockQuantity() < request.quantity()) {
            throw new IllegalStateException("Sản phẩm đã hết hàng hoặc không đủ số lượng trong kho.");
        }

        // Trừ số lượng tồn kho
        product.setStockQuantity(product.getStockQuantity() - request.quantity());
        productRepository.save(product);

        // Tính tổng tiền
        double totalAmount = product.getPrice() * request.quantity();

        Order order = new Order();
        order.setUserId(user.getId());
        order.setTotalAmount(totalAmount);
        order.setStatus(OrderStatus.PENDING);
        order.setShippingAddress(request.shippingAddress().trim());
        order.setPhone(request.phone().trim());

        Order savedOrder = orderRepository.save(order);
        return OrderResponse.from(savedOrder);
    }

    // 4. Lấy danh sách đơn hàng của cá nhân đang đăng nhập
    public List<OrderResponse> getMyOrders(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        return orderRepository.findByUserId(user.getId())
                .stream()
                .map(OrderResponse::from)
                .collect(Collectors.toList());
    }
}