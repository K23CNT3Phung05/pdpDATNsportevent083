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

// CN: Nghiệp vụ cửa hàng: quản lý mặt hàng và kho, đặt hàng, tính phí ship, gửi hàng, hủy, hoàn tiền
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
                // Home delivery is bought online, so it is listed only when the seller can take a bank transfer.
                .filter(product -> product.resolvedFulfillmentType() == FulfillmentType.ON_SITE || payee(product) != null)
                .map(product -> ProductResponse.from(product, findVenueName(product.getVenueId())))
                .collect(Collectors.toList());
    }

    /** Admin moderation: remind the shop owner about an item (wrong price, picture, description...). */
    // CN: Admin nhac nho chu shop ve mot mat hang
    public void adminWarnProduct(Long productId, String reason) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        String why = reason == null ? "" : reason.trim();
        if (why.length() < 5) throw new IllegalArgumentException("Ghi rõ nội dung nhắc nhở (ít nhất 5 ký tự).");
        if (why.length() > 300) why = why.substring(0, 300);
        notificationService.notifyUser(product.getOwnerId(), "Quản trị viên nhắc nhở về mặt hàng",
                "Mặt hàng \"" + product.getName() + "\": " + why + " Vui lòng sửa lại trong mục Mặt hàng của sân.", "SYSTEM");
    }

    /** Admin moderation: take a violating item off sale and tell its owner why. */
    @Transactional
    // CN: Admin go mat hang vi pham
    public void adminRemoveProduct(Long productId, String reason) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        String why = reason == null || reason.isBlank() ? "vi phạm quy định đăng bán" : reason.trim();
        if (why.length() > 300) why = why.substring(0, 300);
        deleteProduct(productId);
        notificationService.notifyUser(product.getOwnerId(), "Mặt hàng đã bị gỡ",
                "Quản trị viên đã gỡ \"" + product.getName() + "\" khỏi cửa hàng. Lý do: " + why + ".", "SYSTEM");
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
        requireBankForDelivery(owner, product);
        product.setOwnerId(owner.getId());
        product.setVenueId(venue.getId());
        product.setActive(true);
        return ProductResponse.from(productRepository.save(product), venue.getName());
    }

    /** Home-delivery items are paid online: the owner must have declared an account to receive the transfer. */
    private static void requireBankForDelivery(User owner, Product product) {
        if (product.resolvedFulfillmentType() == FulfillmentType.DELIVERY
                && !sportevent083.DANTsportevent083.payment.service.VietQr.hasBankAccount(owner)) {
            throw new IllegalStateException("Hàng giao tận nhà cần nhận được chuyển khoản: thêm tài khoản nhận tiền (VietQR) ở mục Tài khoản trước.");
        }
    }

    @Transactional
    public ProductResponse updateOwnerProduct(String ownerEmail, Long productId, ProductCreateRequest request) {
        User owner = requireOwner(ownerEmail);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        if (!owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền sửa sản phẩm này.");
        Venue venue = requireOwnedVenue(owner, request.venueId());
        applyProduct(product, request);
        requireBankForDelivery(owner, product);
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
        return updateOwnerOrderStatus(ownerEmail, orderId, status, null, null, null);
    }

    /** Carrier and waybill are needed when a home delivery leaves the shop; a reason when the shop cancels. */
    @Transactional
    public OrderResponse updateOwnerOrderStatus(String ownerEmail, Long orderId, OrderStatus status, String carrier, String trackingCode, String reason) {
        User owner = requireOwner(ownerEmail);
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        Product product = order.getProductId() == null ? null : productRepository.findById(order.getProductId()).orElse(null);
        if (product == null || !owner.getId().equals(product.getOwnerId())) throw new SecurityException("Bạn không có quyền xử lý đơn hàng này.");
        return updateOrderStatus(orderId, status, carrier, trackingCode, reason);
    }

    /** Who can carry a home delivery. The selling shop is always the one responsible for the parcel. */
    public static final List<String> CARRIERS = List.of("Shop tự giao", "Giao Hàng Nhanh (GHN)", "Giao Hàng Tiết Kiệm (GHTK)",
            "Viettel Post", "J&T Express", "Ahamove", "Grab Express");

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

    /** Shipping quote shown before buying: same numbers the order is then charged. */
    @Transactional
    public ShippingCalculator.Quote quoteShipping(Long productId, Double lat, Double lng, Integer quantity) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + productId));
        if (product.resolvedFulfillmentType() != FulfillmentType.DELIVERY) {
            throw new IllegalStateException("Món này nhận tại sân, không giao hàng.");
        }
        Venue venue = product.getVenueId() == null ? null : venueRepository.findById(product.getVenueId()).orElse(null);
        if (venue == null) throw new IllegalStateException("Shop của sân này hiện chưa sẵn sàng nhận đơn.");
        int qty = quantity == null || quantity < 1 ? 1 : Math.min(quantity, 99);
        return shippingQuote(venue, lat, lng, qty);
    }

    private ShippingCalculator.Quote shippingQuote(Venue venue, Double lat, Double lng, int quantity) {
        if (!ShippingCalculator.validPoint(lat, lng)) {
            throw new IllegalArgumentException("Hãy ghim vị trí nhận hàng trên bản đồ để tính phí giao theo khoảng cách.");
        }
        if (!ShippingCalculator.validPoint(venue.getLatitude(), venue.getLongitude())) {
            throw new IllegalStateException("Shop " + venue.getName() + " chưa ghim vị trí trên bản đồ nên chưa tính được phí giao. Vui lòng liên hệ shop.");
        }
        return ShippingCalculator.quote(venue.getLatitude(), venue.getLongitude(), lat, lng, quantity);
    }

    @Transactional
    // CN: Xu ly dat hang: kiem tra ton kho, tru kho, tinh tien, tao don
    public OrderResponse createOrder(String userEmail, OrderCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        if (user.getRole() == sportevent083.DANTsportevent083.user.entity.UserRole.ORGANIZER) {
            throw new SecurityException("Tài khoản ban tổ chức chỉ quản lý giải đấu, không mua hàng trong cửa hàng.");
        }

        Product product = productRepository.lockById(request.productId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm với ID: " + request.productId()));

        if (!product.isActive()) throw new IllegalStateException("Sản phẩm hiện không còn được bán.");

        FulfillmentType fulfillmentType = product.resolvedFulfillmentType();
        // Every item belongs to the shop of one venue: its owner prepares, ships and gets paid.
        Venue venue = product.getVenueId() == null ? null : venueRepository.findById(product.getVenueId()).orElse(null);
        if (venue == null || !venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalStateException("Shop của sân này hiện chưa sẵn sàng nhận đơn.");
        }
        String receiveAddress;
        String phone;
        if (fulfillmentType == FulfillmentType.ON_SITE) {
            receiveAddress = "Nhận tại sân: " + venue.getName();
            phone = user.getPhone() == null ? "" : user.getPhone();
        } else {
            if (request.shippingAddress() == null || request.shippingAddress().isBlank()) {
                throw new IllegalArgumentException("Vui lòng nhập địa chỉ giao hàng.");
            }
            phone = sportevent083.DANTsportevent083.common.service.InputRules.requirePhone(request.phone(), "Số điện thoại nhận hàng");
            if (request.shippingAddress().trim().length() < 10) {
                throw new IllegalArgumentException("Địa chỉ giao hàng quá ngắn: ghi rõ số nhà, đường, quận/huyện.");
            }
            receiveAddress = request.shippingAddress().trim();
        }

        // Counter items are for players of this venue only: the order hangs on the customer's own booking here.
        Booking serve = null;
        if (fulfillmentType == FulfillmentType.ON_SITE) {
            serve = resolveServeBooking(user, venue, request.serveBookingId());
            if (serve == null) {
                throw new IllegalStateException("Chỉ khách đã đặt sân ở " + venue.getName() + " mới gọi món tại quầy của sân này. Hãy đặt sân trước.");
            }
        }
        String deliveryNote = request.deliveryNote() == null || request.deliveryNote().isBlank() ? null : request.deliveryNote().trim();

        if (product.getStockQuantity() < request.quantity()) {
            throw new IllegalStateException("Sản phẩm đã hết hàng hoặc không đủ số lượng trong kho.");
        }

        product.setStockQuantity(product.getStockQuantity() - request.quantity());
        productRepository.save(product);

        double totalAmount = product.getPrice() * request.quantity();
        ShippingCalculator.Quote ship = null;
        if (fulfillmentType == FulfillmentType.DELIVERY) {
            ship = shippingQuote(venue, request.deliveryLat(), request.deliveryLng(), request.quantity());
            totalAmount += ship.fee();
        }

        Order order = new Order();
        order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        order.setUserId(user.getId());
        order.setProductId(product.getId());
        order.setFulfillmentType(fulfillmentType);
        order.setVenueId(venue.getId());
        order.setVenueName(venue.getName());
        applyServeBooking(order, serve, venue);
        // Collected at the counter: keep the booking it belongs to, but nothing is carried to the court.
        if (fulfillmentType == FulfillmentType.ON_SITE && Boolean.TRUE.equals(request.pickupAtCounter())) order.setCourtName(null);
        if (order.getCustomerName() == null) order.setCustomerName(user.getFullName());
        order.setDeliveryNote(deliveryNote);
        order.setProductName(product.getName());
        order.setQuantity(request.quantity());
        order.setUnitPrice(product.getPrice());
        order.setTotalAmount(totalAmount);
        if (ship != null) {
            order.setShippingFee(ship.fee());
            order.setDistanceKm(ship.distanceKm());
            order.setDeliveryLat(request.deliveryLat());
            order.setDeliveryLng(request.deliveryLng());
            order.setExpectedFrom(LocalDate.now().plusDays(ship.daysMin()));
            order.setExpectedTo(LocalDate.now().plusDays(ship.daysMax()));
        }
        order.setStatus(OrderStatus.PENDING);
        order.setShippingAddress(receiveAddress);
        order.setPhone(phone);
        PaymentMethod method = request.paymentMethod() == null ? PaymentMethod.CASH : request.paymentMethod();
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) throw new IllegalStateException("Chỉ hỗ trợ tiền mặt hoặc chuyển khoản.");
        order.setPaymentMethod(method);
        if (method == PaymentMethod.BANK_TRANSFER && payee(product) == null) {
            throw new IllegalStateException("Shop " + venue.getName() + " chưa nhận chuyển khoản, vui lòng chọn trả tiền mặt.");
        }
        order.setPaymentStatus(PaymentStatus.PENDING);

        Order savedOrder = orderRepository.save(order);
        if (fulfillmentType == FulfillmentType.ON_SITE) {
            String where = savedOrder.getCourtName() == null ? ""
                    : " Mang tới " + savedOrder.getCourtName() + (savedOrder.getServeSlot() != null ? " (" + savedOrder.getServeSlot() + ")." : ".");
            notificationService.notifyUser(venue.getOwnerId(), "Đơn quầy mới", user.getFullName() + " đã đặt " + request.quantity() + " × " + product.getName() + "." + where, "SHOP_ORDER");
        } else {
            notificationService.notifyUser(venue.getOwnerId(), "Đơn giao tận nhà mới", user.getFullName() + " đặt " + request.quantity() + " × " + product.getName() + ", giao tới " + receiveAddress + ".", "SHOP_ORDER");
        }
        return OrderResponse.from(savedOrder);
    }

    /** Who receives a transfer: the owner of the shop that sells the item, if they declared a bank account. */
    private User payee(Product product) {
        User owner = product == null || product.getOwnerId() == null ? null : userRepository.findById(product.getOwnerId()).orElse(null);
        return sportevent083.DANTsportevent083.payment.service.VietQr.hasBankAccount(owner) ? owner : null;
    }

    /** Whether the seller of this product takes bank transfers, so the page only offers the choices that work. */
    public boolean acceptsTransfer(Long productId) {
        Product product = productRepository.findById(productId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sản phẩm."));
        return payee(product) != null;
    }

    // CN: Lay ma VietQR de khach chuyen khoan tien don hang
    public sportevent083.DANTsportevent083.payment.dto.TransferInfo orderTransfer(String email, Long orderId) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        Product product = order.getProductId() == null ? null : productRepository.findById(order.getProductId()).orElse(null);
        boolean allowed = user.getId().equals(order.getUserId()) || user.getRole() == UserRole.ADMIN
                || (product != null && user.getId().equals(product.getOwnerId()));
        if (!allowed) throw new SecurityException("Bạn không xem được thông tin thanh toán của đơn này.");
        if (order.getPaymentMethod() != PaymentMethod.BANK_TRANSFER) throw new IllegalStateException("Đơn này thanh toán bằng tiền mặt.");
        User payee = payee(product);
        if (payee == null) throw new IllegalStateException("Người bán chưa khai báo tài khoản nhận chuyển khoản.");
        boolean paid = order.getPaymentStatus() == PaymentStatus.SUCCESS;
        long amount = paid || order.getStatus() == OrderStatus.CANCELLED ? 0 : Math.round(order.getTotalAmount());
        String content = sportevent083.DANTsportevent083.payment.service.VietQr.transferContent(order.getOrderCode());
        return new sportevent083.DANTsportevent083.payment.dto.TransferInfo(order.getId(), order.getOrderCode(), null, 1, amount,
                payee.getBankBin(), sportevent083.DANTsportevent083.payment.service.VietQr.bankName(payee.getBankBin()),
                payee.getBankAccountNo(), payee.getBankAccountName(), content,
                amount > 0 ? sportevent083.DANTsportevent083.payment.service.VietQr.payload(payee.getBankBin(), payee.getBankAccountNo(), amount, content) : null,
                null, order.getTransferClaimedAt(), paid ? "PAID" : order.getTransferClaimedAt() != null ? "TRANSFER_CLAIMED" : "AWAITING_TRANSFER",
                order.getVenueName() != null ? order.getVenueName() : "shop");
    }

    /** Customer: "I have transferred". The shop is told to check its account (or the bank notice confirms it). */
    @Transactional
    // CN: Khach bao da chuyen khoan tien don hang
    public sportevent083.DANTsportevent083.payment.dto.TransferInfo claimOrderTransfer(String email, Long orderId) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        if (!user.getId().equals(order.getUserId())) throw new SecurityException("Bạn không có quyền với đơn hàng này.");
        if (order.getPaymentMethod() != PaymentMethod.BANK_TRANSFER || order.getStatus() == OrderStatus.CANCELLED) throw new IllegalStateException("Đơn này không chờ chuyển khoản.");
        if (order.getPaymentStatus() != PaymentStatus.SUCCESS && order.getTransferClaimedAt() == null) {
            order.setTransferClaimedAt(java.time.LocalDateTime.now());
            orderRepository.save(order);
            Long ownerId = productRepository.findById(order.getProductId()).map(Product::getOwnerId).orElse(null);
            notificationService.notifyUser(ownerId, "Khách báo đã chuyển khoản", user.getFullName() + " báo đã chuyển " + Math.round(order.getTotalAmount())
                    + "đ cho đơn " + order.getOrderCode() + ". Kiểm tra tài khoản rồi bấm \"Đã thu\".", "PAYMENT");
        }
        return orderTransfer(email, orderId);
    }

    /** Bank notice: money with this order's transfer content arrived. Returns true when the order is now paid. */
    @Transactional
    // CN: Ngan hang bao co: tu xac nhan don hang da thanh toan
    public boolean settleOrderByBank(String compactCode, long amount) {
        Order order = orderRepository.findAll().stream()
                .filter(o -> o.getOrderCode() != null && o.getOrderCode().replaceAll("[^A-Za-z0-9]", "").equalsIgnoreCase(compactCode))
                .findFirst().orElse(null);
        if (order == null || order.getStatus() == OrderStatus.CANCELLED) return false;
        if (order.getPaymentStatus() == PaymentStatus.SUCCESS) return true;
        if (amount + 0.5 < order.getTotalAmount()) return false;
        order.setPaymentStatus(PaymentStatus.SUCCESS);
        orderRepository.save(order);
        notificationService.notifyUser(order.getUserId(), "Đã nhận chuyển khoản", "Ngân hàng đã báo có " + amount + "đ cho đơn " + order.getOrderCode() + ". Đơn đã được thanh toán.", "PAYMENT");
        Long ownerId = productRepository.findById(order.getProductId()).map(Product::getOwnerId).orElse(null);
        notificationService.notifyUser(ownerId, "Tiền đơn hàng đã vào tài khoản", "Đơn " + order.getOrderCode() + " đã nhận " + amount + "đ qua chuyển khoản.", "PAYMENT");
        return true;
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
        return updateOrderStatus(orderId, status, null, null, null);
    }

    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, OrderStatus status, String carrier, String trackingCode, String reason) {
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
                    || (current == OrderStatus.SHIPPING && (status == OrderStatus.COMPLETED || status == OrderStatus.CANCELLED));
        if (!allowed && current != status) {
            throw new IllegalStateException("Không thể chuyển đơn hàng từ " + current + " sang " + status + ".");
        }
        if (!isOnSite && status == OrderStatus.SHIPPING && current == OrderStatus.PENDING) {
            // The shop that sells ships the parcel, itself or through a carrier, and tells the customer how to follow it.
            String c = carrier == null ? "" : carrier.trim();
            String code = trackingCode == null ? "" : trackingCode.trim();
            if (!CARRIERS.contains(c)) throw new IllegalArgumentException("Chọn đơn vị giao hàng.");
            if (code.length() < 4 || code.length() > 60) throw new IllegalArgumentException("Shop tự giao".equals(c)
                    ? "Nhập số điện thoại người giao hàng." : "Nhập mã vận đơn của " + c + ".");
            if (order.getPaymentMethod() == PaymentMethod.BANK_TRANSFER && order.getPaymentStatus() != PaymentStatus.SUCCESS) {
                throw new IllegalStateException("Đơn chuyển khoản: xác nhận đã nhận tiền trước khi giao hàng.");
            }
            order.setCarrier(c);
            order.setTrackingCode(code);
            order.setShippedAt(java.time.LocalDateTime.now());
        }
        if (status == OrderStatus.CANCELLED && current != OrderStatus.CANCELLED) {
            String why = reason == null ? "" : reason.trim();
            if (current == OrderStatus.SHIPPING && why.isEmpty()) throw new IllegalArgumentException("Nhập lý do giao không thành công.");
            if (why.length() > 200) why = why.substring(0, 200);
            order.setCancelReason(why.isEmpty() ? null : why);
        }
        if (status == OrderStatus.COMPLETED && order.getBookingId() == null && order.getPaymentStatus() != PaymentStatus.SUCCESS) {
            if (order.getPaymentMethod() == PaymentMethod.CASH) {
                order.setPaymentStatus(PaymentStatus.SUCCESS);
                notificationService.notifyUser(order.getUserId(), "Đã ghi nhận tiền mặt", "Quầy đã ghi nhận thanh toán tiền mặt cho đơn " + order.getOrderCode() + ".", "PAYMENT");
            } else {
                throw new IllegalStateException("Cần xác nhận đã nhận chuyển khoản trước khi hoàn tất đơn.");
            }
        }
        if ((current == OrderStatus.PENDING || current == OrderStatus.SHIPPING) && status == OrderStatus.CANCELLED && order.getProductId() != null) {
            productRepository.findById(order.getProductId()).ifPresent(product -> {
                product.setStockQuantity(product.getStockQuantity() + order.getQuantity());
                productRepository.save(product);
            });
        }
        order.setStatus(status);
        if (status == OrderStatus.READY_FOR_PICKUP) {
            notificationService.notifyUser(order.getUserId(), "Món đã sẵn sàng", order.getProductName() + " đã được quầy chuẩn bị tại " + (order.getVenueName() == null ? "sân" : order.getVenueName()) + ".", "SHOP_ORDER");
        } else if (status == OrderStatus.SHIPPING) {
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đang giao", "Đơn " + order.getOrderCode() + " đang được giao qua "
                    + order.getCarrier() + ("Shop tự giao".equals(order.getCarrier()) ? ", người giao: " : ", mã vận đơn: ") + order.getTrackingCode()
                    + ". Nhận hàng rồi bấm \"Đã nhận hàng\" trong Lịch đặt sân & đơn hàng.", "SHOP_ORDER");
        } else if (status == OrderStatus.COMPLETED) {
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đã hoàn tất", "Đơn " + order.getOrderCode() + " đã được xác nhận giao/nhận thành công.", "SHOP_ORDER");
        } else if (status == OrderStatus.CANCELLED) {
            boolean paid = order.getPaymentStatus() == PaymentStatus.SUCCESS && order.getPaymentMethod() == PaymentMethod.BANK_TRANSFER;
            notificationService.notifyUser(order.getUserId(), "Đơn hàng đã hủy", "Đơn " + order.getOrderCode() + " đã được shop hủy"
                    + (order.getCancelReason() == null ? "" : ": " + order.getCancelReason()) + "."
                    + (paid ? " Shop sẽ hoàn lại tiền đã chuyển cho bạn." : ""), "SHOP_ORDER");
        }
        return OrderResponse.from(orderRepository.save(order));
    }

    /** The customer cancels before the shop has sent or prepared anything; the item goes back into stock. */
    @Transactional
    public OrderResponse cancelByCustomer(String userEmail, Long orderId) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Order order = orderRepository.findById(orderId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đơn hàng."));
        if (!user.getId().equals(order.getUserId())) throw new SecurityException("Bạn không có quyền hủy đơn hàng này.");
        if (order.resolvedFulfillmentType() != FulfillmentType.DELIVERY) throw new IllegalStateException("Món gọi tại quầy gắn với lịch đặt sân: hãy báo quầy của sân để đổi hoặc hủy.");
        if (order.getStatus() != OrderStatus.PENDING) throw new IllegalStateException("Shop đã gửi hoặc chuẩn bị đơn này nên không hủy được nữa.");
        if (order.getProductId() != null) {
            productRepository.findById(order.getProductId()).ifPresent(p -> { p.setStockQuantity(p.getStockQuantity() + order.getQuantity()); productRepository.save(p); });
        }
        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelReason("Khách tự hủy");
        boolean paid = order.getPaymentStatus() == PaymentStatus.SUCCESS;
        Long ownerId = order.getProductId() == null ? null : productRepository.findById(order.getProductId()).map(Product::getOwnerId).orElse(null);
        notificationService.notifyUser(ownerId, "Khách đã hủy đơn", "Khách đã hủy đơn " + order.getOrderCode() + " (" + order.getProductName() + ")."
                + (paid ? " Đơn đã thanh toán: hãy hoàn tiền cho khách rồi bấm \"Đã hoàn tiền\"." : ""), "SHOP_ORDER");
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
        if (paymentStatus == PaymentStatus.REFUNDED) {
            // A paid order the shop cancelled (e.g. delivery failed): the shop has sent the money back.
            if (order.getStatus() != OrderStatus.CANCELLED || order.getPaymentStatus() != PaymentStatus.SUCCESS)
                throw new IllegalStateException("Chỉ ghi nhận hoàn tiền cho đơn đã thanh toán rồi bị hủy.");
            order.setPaymentStatus(PaymentStatus.REFUNDED);
            notificationService.notifyUser(order.getUserId(), "Shop đã hoàn tiền", "Shop đã hoàn " + Math.round(order.getTotalAmount()) + "đ cho đơn " + order.getOrderCode() + ".", "PAYMENT");
            return OrderResponse.from(orderRepository.save(order));
        }
        if (paymentStatus != PaymentStatus.SUCCESS && paymentStatus != PaymentStatus.PENDING) throw new IllegalArgumentException("Trạng thái thanh toán không hợp lệ.");
        if (order.getStatus() == OrderStatus.CANCELLED) throw new IllegalStateException("Đơn đã hủy.");
        order.setPaymentStatus(paymentStatus);
        if (paymentStatus == PaymentStatus.PENDING) order.setTransferClaimedAt(null);
        Order saved = orderRepository.save(order);
        if (paymentStatus == PaymentStatus.SUCCESS) notificationService.notifyUser(order.getUserId(), "Shop đã xác nhận thanh toán", "Shop " + (order.getVenueName() == null ? "" : order.getVenueName() + " ") + "đã xác nhận đã nhận thanh toán đơn " + order.getOrderCode() + ".", "PAYMENT");
        return OrderResponse.from(saved);
    }

    private FulfillmentType resolveRequestedFulfillment(ProductCreateRequest request, String category) {
        return request.fulfillmentType() != null
                ? request.fulfillmentType()
                : Product.inferFulfillmentType(category);
    }

    private String findVenueName(Long venueId) {
        return venueId == null ? null : venueRepository.findById(venueId).map(Venue::getName).orElse(null);
    }
}
