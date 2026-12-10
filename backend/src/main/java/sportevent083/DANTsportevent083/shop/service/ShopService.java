package sportevent083.DANTsportevent083.shop.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.shop.dto.OrderCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;
import sportevent083.DANTsportevent083.shop.dto.ProductCreateRequest;
import sportevent083.DANTsportevent083.shop.dto.ProductResponse;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import java.util.stream.Collectors;

@Service
public class ShopService {

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final VenueRepository venueRepository;
    private final NotificationService notificationService;
    private final BookingRepository bookingRepository;

    public ShopService(ProductRepository productRepository, OrderRepository orderRepository, UserRepository userRepository, VenueRepository venueRepository, NotificationService notificationService, BookingRepository bookingRepository) {
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.venueRepository = venueRepository;
        this.notificationService = notificationService;
        this.bookingRepository = bookingRepository;
    }

    /**
     * The booking a counter order is brought to. An explicit id must be the customer's own live booking at this venue,
     * today or later. Without one, the customer's booking that is playing now (or the next one today) is used, if any.
     */
    private Booking resolveServeBooking(User user, Venue venue, Long requestedId) {
        LocalDate today = LocalDate.now();
        if (requestedId != null) {
            Booking b = bookingRepository.findByIdAndUserIdAndVenueId(requestedId, user.getId(), venue.getId())
                    .orElseThrow(() -> new IllegalArgumentException("Lịch đặt được chọn không thuộc sân này."));
            if (b.getStatus() == BookingStatus.CANCELLED) throw new IllegalStateException("Lịch đặt này đã hủy, hãy chọn lịch khác.");
            if (b.getBookingDate() == null || b.getBookingDate().isBefore(today)) throw new IllegalStateException("Lịch đặt này đã qua.");
            return b;
        }
        LocalTime now = LocalTime.now();
        return bookingRepository.findByVenueIdAndBookingDateAndStatusNot(venue.getId(), today, BookingStatus.CANCELLED).stream()
                .filter(b -> user.getId().equals(b.getUserId()) && !b.isWalkInBooking())
                .filter(b -> b.getEndTime() == null || b.getEndTime().isAfter(now))
                .min(Comparator.comparing((Booking b) -> b.getStartTime() == null ? LocalTime.MIN : b.getStartTime()))
                .orElse(null);
    }

    private static void applyServeBooking(Order order, Booking serve, Venue venue) {
        if (serve == null) return;
        order.setServedBookingId(serve.getId());
        order.setServeDate(serve.getBookingDate());
        order.setServeSlot(serve.getTimeSlot());
        order.setCustomerName(serve.getCustomerName());
        order.setCourtName(venue.courtName(serve.getCourtNo()));
    }

    public List<ProductResponse> getAllProducts() {
        return productRepository.findAll()
                .stream()
                .filter(Product::isActive)
                .filter(product -> product.getOwnerId() == null || (product.getVenueId() != null
                        && venueRepository.findById(product.getVenueId())
                        .map(venue -> venue.isActive() && venue.getStatus() == VenueStatus.APPROVED)
                        .orElse(false)))
                .map(product -> ProductResponse.from(product, findVenueName(product.getVenueId())))
                .collect(Collectors.toList());
    }

    @Transactional
    public ProductResponse createProduct(ProductCreateRequest request) {
        Product product = new Product();
        product.setName(request.name().trim());
        product.setDescription(request.description() != null ? request.description().trim() : null);
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl() != null ? request.imageUrl().trim() : null);
        product.setCategory(request.category() != null && !request.category().isBlank() ? request.category().trim() : "Dụng cụ thể thao");
        product.setBrand(request.brand() != null && !request.brand().isBlank() ? request.brand().trim() : "SportEvent");
        product.setVenueId(request.venueId());
        product.setFulfillmentType(resolveRequestedFulfillment(request, product.getCategory()));
        requireVenueForOnSiteProduct(product);

        Product savedProduct = productRepository.save(product);
        return ProductResponse.from(savedProduct, findVenueName(savedProduct.getVenueId()));
    }

    @Transactional
    public ProductResponse updateProduct(Long productId, ProductCreateRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + productId));
        product.setName(request.name().trim());
        product.setDescription(request.description() != null ? request.description().trim() : null);
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        if (request.imageUrl() != null) product.setImageUrl(request.imageUrl().trim());
        if (request.category() != null && !request.category().isBlank()) product.setCategory(request.category().trim());
        if (request.brand() != null && !request.brand().isBlank()) product.setBrand(request.brand().trim());
        product.setVenueId(request.venueId());
        product.setFulfillmentType(resolveRequestedFulfillment(request, product.getCategory()));
        requireVenueForOnSiteProduct(product);

        Product saved = productRepository.save(product);
        return ProductResponse.from(saved, findVenueName(saved.getVenueId()));
    }

    @Transactional
    public void deleteProduct(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + productId));
        product.setActive(false);
        product.setStockQuantity(0);
        productRepository.save(product);
    }

    public List<ProductResponse> getOwnerProducts(String ownerEmail) {
        User owner = requireOwner(ownerEmail);
        return productRepository.findByOwnerIdAndActiveTrue(owner.getId()).stream()
                .map(product -> ProductResponse.from(product, findVenueName(product.getVenueId()))).toList();
    }

    @Transactional
    public ProductResponse createOwnerProduct(String ownerEmail, ProductCreateRequest request) {
        User owner = requireOwner(ownerEmail);
        Venue venue = requireOwnedVenue(owner, request.venueId());
        Product product = new Product();
        applyProduct(product, request);
        product.setOwnerId(owner.getId());
        product.setVenueId(venue.getId());
        product.setActive(true);
        return ProductResponse.from(productRepository.save(product), venue.getName());
    }

    @Transactional
    public ProductResponse updateOwnerProduct(String ownerEmail, Long productId, ProductCreateRequest request) {
        User owner = requireOwner(ownerEmail);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        if (!owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền sửa sản phẩm này.");
        Venue venue = requireOwnedVenue(owner, request.venueId());
        applyProduct(product, request);
        product.setStockReason("ADJUST");
        product.setStockNote("Sửa số tồn trong thông tin mặt hàng");
        product.setVenueId(venue.getId());
        product.setActive(true);
        return ProductResponse.from(productRepository.save(product), venue.getName());
    }

    /* ------------------------------------------------------------------ stock slips */

    public record StockSlipRequest(String type, Integer quantity, String note) { }

    public record StockLine(Long id, Long productId, String productName, String type, Integer quantity,
                            Integer balanceAfter, String note, String actorName, java.time.LocalDateTime createdAt) { }

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.shop.repository.StockMovementRepository stockMovementRepository;

    /**
     * Owner enters a stock slip: IN (goods received, quantity added), OUT (damaged, used, taken out; quantity removed)
     * or ADJUST (stock count: quantity is the counted stock).
     */
    @Transactional
    public ProductResponse addStockSlip(String ownerEmail, Long productId, StockSlipRequest request) {
        User owner = requireOwner(ownerEmail);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        if (!owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền sửa kho của sản phẩm này.");
        String type = request.type() == null ? "" : request.type().trim().toUpperCase();
        Integer qty = request.quantity();
        if (qty == null || qty < 0 || qty > 100000) throw new IllegalArgumentException("Số lượng không hợp lệ.");
        int stock = product.getStockQuantity() == null ? 0 : product.getStockQuantity();
        int next = switch (type) {
            case "IN" -> { if (qty == 0) throw new IllegalArgumentException("Số lượng nhập phải lớn hơn 0."); yield stock + qty; }
            case "OUT" -> {
                if (qty == 0) throw new IllegalArgumentException("Số lượng xuất phải lớn hơn 0.");
                if (qty > stock) throw new IllegalStateException("Chỉ còn " + stock + " trong kho.");
                yield stock - qty;
            }
            case "ADJUST" -> qty;
            default -> throw new IllegalArgumentException("Loại phiếu phải là nhập, xuất hoặc kiểm kê.");
        };
        if (next == stock) throw new IllegalStateException("Số tồn không thay đổi.");
        String note = request.note() == null || request.note().isBlank() ? null : request.note().trim();
        if (note != null && note.length() > 200) note = note.substring(0, 200);
        product.setStockReason(type);
        product.setStockNote(note != null ? note : switch (type) { case "IN" -> "Nhập hàng"; case "OUT" -> "Xuất kho"; default -> "Kiểm kê"; });
        product.setStockQuantity(next);
        return ProductResponse.from(productRepository.save(product), findVenueName(product.getVenueId()));
    }

    /** Stock slip lines of the owner's products, newest first (all products, or one). */
    public List<StockLine> getStockLines(String ownerEmail, Long productId) {
        User owner = requireOwner(ownerEmail);
        java.util.Map<Long, String> names = new java.util.HashMap<>();
        productRepository.findAll().stream().filter(p -> owner.getId().equals(p.getOwnerId())).forEach(p -> names.put(p.getId(), p.getName()));
        if (productId != null && !names.containsKey(productId)) throw new SecurityException("Bạn không xem được kho của sản phẩm này.");
        if (names.isEmpty()) return List.of();
        var lines = productId != null ? stockMovementRepository.findTop200ByProductIdOrderByCreatedAtDescIdDesc(productId)
                : stockMovementRepository.findTop300ByProductIdInOrderByCreatedAtDescIdDesc(names.keySet());
        return lines.stream().map(m -> new StockLine(m.getId(), m.getProductId(), names.get(m.getProductId()), m.getType(),
                m.getQuantity(), m.getBalanceAfter(), m.getNote(), m.getActorName(), m.getCreatedAt())).toList();
    }

    @Transactional
    public void deleteOwnerProduct(String ownerEmail, Long productId) {
        User owner = requireOwner(ownerEmail);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        if (!owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền xóa sản phẩm này.");
        deleteProduct(productId);
    }

    public List<OrderResponse> getOwnerOrders(String ownerEmail) {
        User owner = requireOwner(ownerEmail);
        return orderRepository.findAll().stream()
                .filter(order -> order.getProductId() != null)
                .filter(order -> productRepository.findById(order.getProductId())
                        .map(product -> owner.getId().equals(product.getOwnerId())).orElse(false))
                .map(this::withCourt).toList();
    }

    /** Orders saved before courts were recorded on them: show the court and slot of their booking (nothing is saved). */
    private OrderResponse withCourt(Order order) {
        OrderResponse r = OrderResponse.from(order);
        if (order.getCourtName() != null) return r;
        Long bookingId = order.getServedBookingId() != null ? order.getServedBookingId() : order.getBookingId();
        if (bookingId == null) return r;
        return bookingRepository.findById(bookingId)
                .flatMap(b -> venueRepository.findById(b.getVenueId())
                        .map(v -> r.withServe(v.courtName(b.getCourtNo()), b.getTimeSlot(), b.getBookingDate(), b.getCustomerName())))
                .orElse(r);
    }

    @Transactional
    public OrderResponse updateOwnerOrderStatus(String ownerEmail, Long orderId, OrderStatus status) {
        User owner = requireOwner(ownerEmail);
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        Product product = order.getProductId() == null ? null : productRepository.findById(order.getProductId()).orElse(null);
        if (product == null || !owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền xử lý đơn hàng này.");
        return updateOrderStatus(orderId, status);
    }

    private User requireOwner(String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        if (user.getRole() != UserRole.OWNER) throw new SecurityException("Chức năng này dành cho chủ sân.");
        return user;
    }

    private Venue requireOwnedVenue(User owner, Long venueId) {
        if (venueId == null) throw new IllegalArgumentException("Vui lòng chọn sân kinh doanh sản phẩm.");
        Venue venue = venueRepository.findById(venueId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (!owner.getId().equals(venue.getOwnerId())) throw new SecurityException("Sân được chọn không thuộc tài khoản của bạn.");
        if (!venue.isActive()) throw new IllegalStateException("Sân đã lưu trữ, hãy mở lại sân trước khi kinh doanh.");
        return venue;
    }

    private void applyProduct(Product product, ProductCreateRequest request) {
        product.setName(request.name().trim());
        product.setDescription(request.description() == null ? null : request.description().trim());
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl() == null ? null : request.imageUrl().trim());
        product.setCategory(request.category() == null || request.category().isBlank() ? "Đồ ăn & nước uống" : request.category().trim());
        product.setBrand(request.brand() == null || request.brand().isBlank() ? "Quầy sân" : request.brand().trim());
        product.setFulfillmentType(resolveRequestedFulfillment(request, product.getCategory()));
    }

    @Transactional
    public OrderResponse createOrder(String userEmail, OrderCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        if (user.getRole() == sportevent083.DANTsportevent083.user.entity.UserRole.ORGANIZER) {
            throw new SecurityException("Tài khoản ban tổ chức chỉ quản lý giải đấu, không mua hàng trong cửa hàng.");
        }

        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + request.productId()));

        if (!product.isActive()) throw new IllegalStateException("Sản phẩm hiện không còn được bán.");

        FulfillmentType fulfillmentType = product.resolvedFulfillmentType();
        Venue venue = null;
        String receiveAddress;
        String phone;
        if (fulfillmentType == FulfillmentType.ON_SITE) {
            venue = product.getVenueId() == null ? null : venueRepository.findById(product.getVenueId()).orElse(null);
            if (venue == null || !venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
                throw new IllegalStateException("Quầy sân hiện chưa sẵn sàng nhận đơn.");
            }
            receiveAddress = "Nhận tại sân: " + venue.getName();
            phone = user.getPhone() == null ? "" : user.getPhone();
        } else {
            if (request.shippingAddress() == null || request.shippingAddress().isBlank()) {
                throw new IllegalArgumentException("Vui lòng nhập địa chỉ giao hàng.");
            }
            phone = request.phone() == null ? "" : request.phone().trim();
            long phoneDigits = phone.chars().filter(Character::isDigit).count();
            if (phoneDigits < 9 || phoneDigits > 15) {
                throw new IllegalArgumentException("Số điện thoại giao hàng cần có từ 9 đến 15 chữ số.");
            }
            receiveAddress = request.shippingAddress().trim();
        }

        Booking serve = venue == null || Boolean.TRUE.equals(request.pickupAtCounter()) ? null : resolveServeBooking(user, venue, request.serveBookingId());
        String deliveryNote = request.deliveryNote() == null || request.deliveryNote().isBlank() ? null : request.deliveryNote().trim();

        if (product.getStockQuantity() < request.quantity()) {
            throw new IllegalStateException("Sản phẩm đã hết hàng hoặc không đủ số lượng trong kho.");
        }

        product.setStockQuantity(product.getStockQuantity() - request.quantity());
        productRepository.save(product);

        double totalAmount = product.getPrice() * request.quantity();

        Order order = new Order();
        order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        order.setUserId(user.getId());
        order.setProductId(product.getId());
        order.setFulfillmentType(fulfillmentType);
        if (venue != null) {
            order.setVenueId(venue.getId());
            order.setVenueName(venue.getName());
            applyServeBooking(order, serve, venue);
            if (order.getCustomerName() == null) order.setCustomerName(user.getFullName());
        }
        order.setDeliveryNote(deliveryNote);
        order.setProductName(product.getName());
        order.setQuantity(request.quantity());
        order.setUnitPrice(product.getPrice());
        order.setTotalAmount(totalAmount);
        order.setStatus(OrderStatus.PENDING);
        order.setShippingAddress(receiveAddress);
        order.setPhone(phone);
        PaymentMethod method = request.paymentMethod() == null ? PaymentMethod.CASH : request.paymentMethod();
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) throw new IllegalStateException("Chỉ hỗ trợ tiền mặt hoặc chuyển khoản.");
        order.setPaymentMethod(method);
        order.setPaymentStatus(PaymentStatus.PENDING);

        Order savedOrder = orderRepository.save(order);
        if (venue != null) {
            String where = savedOrder.getCourtName() != null && savedOrder.getServeSlot() != null
                    ? " Mang tới " + savedOrder.getCourtName() + " (" + savedOrder.getServeSlot() + ")." : "";
            notificationService.notifyUser(venue.getOwnerId(), "Đơn quầy mới", user.getFullName() + " đã đặt " + request.quantity() + " × " + product.getName() + "." + where, "SHOP_ORDER");
        }
        return OrderResponse.from(savedOrder);
    }

    public List<OrderResponse> getMyOrders(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        return orderRepository.findByUserId(user.getId())
                .stream()
                .map(OrderResponse::from)
                .collect(Collectors.toList());
    }

    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAll()
                .stream()
                .map(OrderResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, OrderStatus status) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng với ID: " + orderId));
        if (status == null) {
            throw new IllegalArgumentException("Trạng thái đơn hàng không hợp lệ.");
        }
        OrderStatus current = order.getStatus();
        if (current == OrderStatus.CANCELLED || current == OrderStatus.COMPLETED) {
            if (current != status) {
                throw new IllegalStateException("Đơn hàng đã kết thúc và không thể đổi trạng thái.");
            }
            return OrderResponse.from(order);
        }
        boolean isOnSite = order.resolvedFulfillmentType() == FulfillmentType.ON_SITE;
        boolean allowed = isOnSite
                ? (current == OrderStatus.PENDING && (status == OrderStatus.READY_FOR_PICKUP || status == OrderStatus.CANCELLED))
                    || (current == OrderStatus.READY_FOR_PICKUP && status == OrderStatus.COMPLETED)
                : (current == OrderStatus.PENDING && (status == OrderStatus.SHIPPING || status == OrderStatus.CANCELLED))
                    || (current == OrderStatus.SHIPPING && status == OrderStatus.COMPLETED);
        if (!allowed && current != status) {
            throw new IllegalStateException("Không thể chuyển đơn hàng từ " + current + " sang " + status + ".");
        }
        if (status == OrderStatus.COMPLETED && order.getBookingId() == null && order.getPaymentStatus() != PaymentStatus.SUCCESS) {
            if (order.getPaymentMethod() == PaymentMethod.CASH) {
                order.setPaymentStatus(PaymentStatus.SUCCESS);
                notificationService.notifyUser(order.getUserId(), "Đã ghi nhận tiền mặt", "Quầy đã ghi nhận thanh toán tiền mặt cho đơn " + order.getOrderCode() + ".", "PAYMENT");
            } else {
                throw new IllegalStateException("Quầy cần xác nhận đã nhận chuyển khoản trước khi hoàn tất đơn.");
            }
        }
        if (current == OrderStatus.PENDING && status == OrderStatus.CANCELLED && order.getProductId() != null) {
            productRepository.findById(order.getProductId()).ifPresent(product -> {
                product.setStockQuantity(product.getStockQuantity() + order.getQuantity());
                productRepository.save(product);
            });
        }
        order.setStatus(status);
        if (status == OrderStatus.READY_FOR_PICKUP) {
            notificationService.notifyUser(order.getUserId(), "Món đã sẵn sàng", order.getProductName() + " đã được quầy chuẩn bị tại " + (order.getVenueName() == null ? "sân" : order.getVenueName()) + ".", "SHOP_ORDER");
        } else if (status == OrderStatus.SHIPPING) {
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đang giao", "Đơn " + order.getOrderCode() + " đã được bàn giao cho vận chuyển.", "SHOP_ORDER");
        } else if (status == OrderStatus.COMPLETED) {
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đã hoàn tất", "Đơn " + order.getOrderCode() + " đã được xác nhận giao/nhận thành công.", "SHOP_ORDER");
        } else if (status == OrderStatus.CANCELLED) {
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đã hủy", "Đơn " + order.getOrderCode() + " đã được quầy hủy.", "SHOP_ORDER");
        }
        return OrderResponse.from(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse confirmCustomerReceived(String userEmail, Long orderId) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        if (!user.getId().equals(order.getUserId())) throw new SecurityException("Bạn không có quyền xác nhận đơn hàng này.");
        if (order.getStatus() != OrderStatus.READY_FOR_PICKUP && order.getStatus() != OrderStatus.SHIPPING) throw new IllegalStateException("Đơn hàng chưa sẵn sàng để xác nhận đã nhận.");
        if (order.getBookingId() == null && order.getPaymentStatus() != PaymentStatus.SUCCESS && order.getPaymentMethod() == PaymentMethod.CASH) {
            order.setPaymentStatus(PaymentStatus.SUCCESS);
            notificationService.notifyUser(order.getUserId(), "Đã ghi nhận tiền mặt", "Đơn " + order.getOrderCode() + " đã được thanh toán tiền mặt khi nhận.", "PAYMENT");
        }
        if (order.getBookingId() == null && order.getPaymentStatus() != PaymentStatus.SUCCESS) throw new IllegalStateException("Đơn chuyển khoản cần chờ quầy xác nhận thanh toán trước.");
        order.setStatus(OrderStatus.COMPLETED);
        notificationService.notifyUser(order.getVenueId() == null ? null : productRepository.findById(order.getProductId()).map(Product::getOwnerId).orElse(null), "Khách đã nhận đơn", "Khách đã xác nhận đã nhận đơn " + order.getOrderCode() + ".", "SHOP_ORDER");
        return OrderResponse.from(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse updateOrderPaymentStatus(String ownerEmail, Long orderId, PaymentStatus paymentStatus) {
        User owner = requireOwner(ownerEmail);
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        Product product = order.getProductId() == null ? null : productRepository.findById(order.getProductId()).orElse(null);
        if (product == null || !owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền xác nhận thanh toán đơn này.");
        if (paymentStatus != PaymentStatus.SUCCESS && paymentStatus != PaymentStatus.PENDING) throw new IllegalArgumentException("Trạng thái thanh toán không hợp lệ.");
        order.setPaymentStatus(paymentStatus);
        Order saved = orderRepository.save(order);
        if (paymentStatus == PaymentStatus.SUCCESS) notificationService.notifyUser(order.getUserId(), "Quầy đã xác nhận thanh toán", "Quầy đã xác nhận đã nhận thanh toán đơn " + order.getOrderCode() + ".", "PAYMENT");
        return OrderResponse.from(saved);
    }

    private FulfillmentType resolveRequestedFulfillment(ProductCreateRequest request, String category) {
        return request.fulfillmentType() != null
                ? request.fulfillmentType()
                : Product.inferFulfillmentType(category);
    }

    private void requireVenueForOnSiteProduct(Product product) {
        if (product.resolvedFulfillmentType() != FulfillmentType.ON_SITE) return;
        if (product.getVenueId() == null) {
            throw new IllegalArgumentException("Mặt hàng dùng tại sân cần được gắn với một sân cụ thể.");
        }
        Venue venue = venueRepository.findById(product.getVenueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân phục vụ mặt hàng này."));
        if (!venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalStateException("Chỉ có thể mở bán tại sân đã được duyệt.");
        }
    }

    private String findVenueName(Long venueId) {
        return venueId == null ? null : venueRepository.findById(venueId).map(Venue::getName).orElse(null);
    }
}
