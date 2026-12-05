package sportevent083.DANTsportevent083.booking.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.dto.BookingCreateRequest;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.dto.BookingStatusUpdateRequest;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.entity.Payment;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.payment.repository.PaymentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.entity.FulfillmentType;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;
import sportevent083.DANTsportevent083.notification.service.NotificationService;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class BookingService {

    private static final DateTimeFormatter TIME_FORMATTER = DateTimeFormatter.ofPattern("HH:mm");

    private final BookingRepository bookingRepository;
    private final VenueRepository venueRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final NotificationService notificationService;

    public BookingService(BookingRepository bookingRepository,
                          VenueRepository venueRepository,
                          UserRepository userRepository,
                          PaymentRepository paymentRepository,
                          ProductRepository productRepository,
                          OrderRepository orderRepository,
                          NotificationService notificationService) {
        this.bookingRepository = bookingRepository;
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public BookingResponse createBooking(String userEmail, BookingCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Venue venue = venueRepository.findById(request.venueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + request.venueId()));

        if (!venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalStateException("Cơ sở sân này hiện chưa được duyệt để đặt lịch.");
        }

        List<String> availableSlots = java.util.Arrays.stream((venue.getSlots() == null ? Venue.DEFAULT_SLOTS : venue.getSlots()).split(","))
                .map(String::trim).filter(s -> !s.isBlank()).toList();

        LocalTime start = request.startTime();
        LocalTime end = request.endTime();
        String slotLabel = request.timeSlot();

        if ((start == null || end == null) && slotLabel != null && !slotLabel.isBlank()) {
            LocalTime[] parsed = parseTimeSlot(slotLabel);
            start = parsed[0];
            end = parsed[1];
        }

        if (start == null || end == null) {
            throw new IllegalArgumentException("Vui lòng chọn khung giờ hoặc giờ bắt đầu / kết thúc hợp lệ.");
        }

        if (!start.isBefore(end)) {
            throw new IllegalArgumentException("Giờ bắt đầu phải trước giờ kết thúc.");
        }
        if (request.bookingDate().isEqual(LocalDate.now()) && !start.isAfter(LocalTime.now())) {
            throw new IllegalArgumentException("Khung giờ đã bắt đầu hoặc đã qua. Vui lòng chọn giờ khác.");
        }

        if (slotLabel == null || slotLabel.isBlank()) {
            slotLabel = start.format(TIME_FORMATTER) + " - " + end.format(TIME_FORMATTER);
        }
        final String chosenSlot = slotLabel.trim();
        if (availableSlots.stream().noneMatch(s -> s.equalsIgnoreCase(chosenSlot))) {
            throw new IllegalArgumentException("Khung giờ này không nằm trong giờ hoạt động của sân. Vui lòng chọn giờ đang mở bán.");
        }

        boolean isConflict = bookingRepository.existsByVenueIdAndBookingDateAndStatusNotAndStartTimeLessThanAndEndTimeGreaterThan(
                venue.getId(),
                request.bookingDate(),
                BookingStatus.CANCELLED,
                end,
                start
        );

        if (isConflict) {
            throw new IllegalStateException("Khung giờ này đã có người đặt lịch. Vui lòng chọn khung giờ khác.");
        }

        long minutes = Duration.between(start, end).toMinutes();
        double courtPrice = Math.round(Math.max(1.0, minutes / 60.0) * venue.getPricePerHour());
        List<BookingCreateRequest.ShopItemRequest> requestedItems = request.shopItems() == null ? List.of() : request.shopItems();
        List<Product> orderedProducts = requestedItems.stream().map(item -> {
            Product product = productRepository.findById(item.productId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy món đã chọn."));
            if (!product.isActive() || product.resolvedFulfillmentType() != FulfillmentType.ON_SITE || !venue.getId().equals(product.getVenueId())) {
                throw new IllegalArgumentException("Món đã chọn không bán tại sân này.");
            }
            if (item.quantity() == null || item.quantity() < 1 || product.getStockQuantity() < item.quantity()) {
                throw new IllegalStateException("Món " + product.getName() + " không đủ số lượng trong kho.");
            }
            return product;
        }).toList();
        double shopTotal = 0;
        for (int i = 0; i < requestedItems.size(); i++) shopTotal += orderedProducts.get(i).getPrice() * requestedItems.get(i).quantity();
        double totalPrice = courtPrice + shopTotal;

        PaymentMethod method = request.paymentMethod() != null ? request.paymentMethod() : PaymentMethod.CASH;
        if (method == PaymentMethod.VNPAY || method == PaymentMethod.MOMO) {
            throw new IllegalStateException("Cổng thanh toán trực tuyến chưa được cấu hình. Vui lòng chọn tiền mặt hoặc chuyển khoản.");
        }

        Booking booking = new Booking();
        booking.setBookingCode("SE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setUserId(user.getId());
        booking.setVenueId(venue.getId());
        booking.setBookingDate(request.bookingDate());
        booking.setStartTime(start);
        booking.setEndTime(end);
        booking.setTimeSlot(slotLabel.trim());
        booking.setCustomerName(request.customerName() != null && !request.customerName().isBlank()
                ? request.customerName().trim() : user.getFullName());
        booking.setCustomerPhone(request.customerPhone() != null && !request.customerPhone().isBlank()
                ? request.customerPhone().trim() : user.getPhone());
        booking.setCustomerEmail(request.customerEmail() != null && !request.customerEmail().isBlank()
                ? request.customerEmail().trim() : user.getEmail());
        booking.setNote(request.note() != null ? request.note().trim() : null);
        booking.setTotalPrice(totalPrice);
        booking.setPaymentMethod(method);
        booking.setPaymentStatus(PaymentStatus.PENDING);
        booking.setStatus(BookingStatus.PENDING);

        Booking savedBooking = bookingRepository.save(booking);

        // Khởi tạo bản ghi Payment tương ứng
        Payment payment = new Payment();
        payment.setUserId(user.getId());
        payment.setBookingId(savedBooking.getId());
        payment.setAmount(totalPrice);
        payment.setPaymentMethod(method);
        payment.setStatus(PaymentStatus.PENDING);
        payment.setTransactionCode("TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        paymentRepository.save(payment);

        for (int i = 0; i < requestedItems.size(); i++) {
            Product product = orderedProducts.get(i);
            int quantity = requestedItems.get(i).quantity();
            product.setStockQuantity(product.getStockQuantity() - quantity);
            productRepository.save(product);
            Order order = new Order();
            order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
            order.setUserId(user.getId());
            order.setProductId(product.getId());
            order.setBookingId(savedBooking.getId());
            order.setFulfillmentType(FulfillmentType.ON_SITE);
            order.setVenueId(venue.getId());
            order.setVenueName(venue.getName());
            order.setProductName(product.getName());
            order.setQuantity(quantity);
            order.setUnitPrice(product.getPrice());
            order.setTotalAmount(product.getPrice() * quantity);
            order.setStatus(OrderStatus.PENDING);
            order.setShippingAddress("Nhận tại sân: " + venue.getName());
            order.setPhone("");
            order.setPaymentMethod(method);
            order.setPaymentStatus(PaymentStatus.PENDING);
            orderRepository.save(order);
        }
        notificationService.notifyUser(venue.getOwnerId(), "Có lịch đặt sân mới", user.getFullName() + " vừa đặt " + slotLabel.trim() + " tại " + venue.getName() + (requestedItems.isEmpty() ? "." : " và đặt thêm món tại quầy."), "BOOKING");

        return bookingResponse(savedBooking, venue);
    }

    public List<BookingResponse> getMyBookings(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Map<Long, Venue> venueMap = venueRepository.findAll().stream()
                .collect(Collectors.toMap(Venue::getId, v -> v, (a, b) -> a));

        return bookingRepository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(b -> {
                    Venue v = venueMap.get(b.getVenueId());
                    return v == null ? BookingResponse.from(b, "Sân thể thao không xác định") : bookingResponse(b, v);
                })
                .collect(Collectors.toList());
    }

    public List<BookingResponse> getOwnerBookings(String ownerEmail) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));

        List<Venue> ownerVenues = owner.getRole() == UserRole.ADMIN
                ? venueRepository.findAll()
                : venueRepository.findByOwnerId(owner.getId());

        if (ownerVenues.isEmpty()) {
            return List.of();
        }

        Map<Long, Venue> venueMap = ownerVenues.stream()
                .collect(Collectors.toMap(Venue::getId, v -> v, (a, b) -> a));

        List<Long> venueIds = ownerVenues.stream().map(Venue::getId).toList();
        return bookingRepository.findByVenueIdInOrderByCreatedAtDesc(venueIds)
                .stream()
                .map(b -> {
                    Venue v = venueMap.get(b.getVenueId());
                    return v == null ? BookingResponse.from(b, "Sân thể thao") : bookingResponse(b, v);
                })
                .collect(Collectors.toList());
    }

    public List<String> getBookedSlots(Long venueId, LocalDate date) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));
        if (!venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId);
        }
        LocalDate targetDate = date != null ? date : LocalDate.now();
        return bookingRepository.findByVenueIdAndBookingDateAndStatusNot(venueId, targetDate, BookingStatus.CANCELLED)
                .stream()
                .map(b -> (b.getTimeSlot() != null && !b.getTimeSlot().isBlank())
                        ? b.getTimeSlot()
                        : b.getStartTime().format(TIME_FORMATTER) + " - " + b.getEndTime().format(TIME_FORMATTER))
                .distinct()
                .toList();
    }

    @Transactional
    public BookingResponse cancelBooking(Long bookingId, String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + bookingId));

        Venue venue = venueRepository.findById(booking.getVenueId()).orElse(null);

        boolean isOwnerOfVenue = venue != null && venue.getOwnerId().equals(user.getId());
        boolean isAdmin = user.getRole() == UserRole.ADMIN;
        boolean isCustomer = booking.getUserId().equals(user.getId());
        if (!isCustomer && !isOwnerOfVenue && !isAdmin) {
            throw new SecurityException("Bạn không có quyền hủy lịch đặt sân này.");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("Lịch đặt này đã bị hủy trước đó.");
        }
        if (booking.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Không thể hủy lịch đã hoàn thành.");
        }
        if (isCustomer && booking.getStatus() != BookingStatus.PENDING) {
            throw new IllegalStateException("Bạn chỉ có thể tự hủy lịch đang chờ xác nhận.");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        cancelBookingPayment(booking);
        cancelLinkedShopOrders(booking.getId());
        Booking updatedBooking = bookingRepository.save(booking);
        notificationService.notifyUser(booking.getUserId(), "Lịch đặt sân đã bị hủy", "Lịch " + booking.getBookingCode() + " tại " + (venue == null ? "sân" : venue.getName()) + " đã được hủy.", "BOOKING");
        if (isCustomer && venue != null) notificationService.notifyUser(venue.getOwnerId(), "Khách đã hủy lịch", "Lịch " + booking.getBookingCode() + " đã được khách hủy.", "BOOKING");

        return venue != null ? bookingResponse(updatedBooking, venue) : BookingResponse.from(updatedBooking, "Sân thể thao không xác định");
    }

    @Transactional
    public BookingResponse updateBookingStatus(Long bookingId, String actorEmail, BookingStatusUpdateRequest request) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + bookingId));

        Venue venue = venueRepository.findById(booking.getVenueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân liên quan."));

        if (!venue.getOwnerId().equals(actor.getId()) && actor.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền cập nhật đơn đặt sân của cơ sở này.");
        }

        BookingStatus nextStatus = request.status() != null ? request.status() : booking.getStatus();
        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.COMPLETED) {
            if (nextStatus != booking.getStatus()) {
                throw new IllegalStateException("Lịch đặt đã kết thúc và không thể đổi trạng thái.");
            }
        } else if (booking.getStatus() == BookingStatus.PENDING
                && nextStatus != BookingStatus.PENDING
                && nextStatus != BookingStatus.CONFIRMED
                && nextStatus != BookingStatus.CANCELLED) {
            throw new IllegalStateException("Trạng thái tiếp theo của lịch đang chờ không hợp lệ.");
        } else if (booking.getStatus() == BookingStatus.CONFIRMED
                && nextStatus != BookingStatus.CONFIRMED
                && nextStatus != BookingStatus.COMPLETED
                && nextStatus != BookingStatus.CANCELLED) {
            throw new IllegalStateException("Trạng thái tiếp theo của lịch đã xác nhận không hợp lệ.");
        }
        if (request.paymentStatus() == PaymentStatus.SUCCESS
                && nextStatus != BookingStatus.CONFIRMED
                && nextStatus != BookingStatus.COMPLETED) {
            throw new IllegalStateException("Chỉ xác nhận thanh toán cho lịch đã được xác nhận.");
        }
        if (nextStatus == BookingStatus.COMPLETED
                && booking.getPaymentStatus() != PaymentStatus.SUCCESS
                && request.paymentStatus() != PaymentStatus.SUCCESS) {
            throw new IllegalStateException("Cần xác nhận thanh toán trước khi hoàn tất lịch.");
        }

        if (request.status() != null) {
            booking.setStatus(request.status());
            if (request.status() == BookingStatus.CANCELLED) {
                cancelBookingPayment(booking);
                cancelLinkedShopOrders(booking.getId());
            }
        }
        if (request.paymentStatus() != null) {
            booking.setPaymentStatus(request.paymentStatus());
            paymentRepository.findByBookingId(booking.getId()).ifPresent(p -> {
                p.setStatus(request.paymentStatus());
                paymentRepository.save(p);
            });
            orderRepository.findByBookingId(booking.getId()).forEach(order -> {
                order.setPaymentStatus(request.paymentStatus());
                orderRepository.save(order);
            });
        }

        Booking saved = bookingRepository.save(booking);
        if (request.status() != null) {
            notificationService.notifyUser(booking.getUserId(), "Cập nhật lịch đặt sân", nextStatus == BookingStatus.CONFIRMED ? "Sân " + venue.getName() + " đã xác nhận lịch " + booking.getTimeSlot() + "." : "Lịch đặt sân tại " + venue.getName() + " đã được cập nhật: " + nextStatus + ".", "BOOKING");
        }
        if (request.paymentStatus() == PaymentStatus.SUCCESS) notificationService.notifyUser(booking.getUserId(), "Đã xác nhận thanh toán", "Khoản thanh toán " + Math.round(booking.getTotalPrice()) + " ₫ cho lịch " + booking.getBookingCode() + " đã được quầy xác nhận.", "PAYMENT");
        return bookingResponse(saved, venue);
    }

    private BookingResponse bookingResponse(Booking booking, Venue venue) {
        List<OrderResponse> items = orderRepository.findByBookingId(booking.getId()).stream().map(OrderResponse::from).toList();
        double shopTotal = items.stream().mapToDouble(i -> i.totalAmount() == null ? 0 : i.totalAmount()).sum();
        return BookingResponse.from(booking, venue.getName(), venue.getAddress(), booking.getTotalPrice() - shopTotal, items);
    }

    private void cancelLinkedShopOrders(Long bookingId) {
        orderRepository.findByBookingId(bookingId).stream().filter(order -> order.getStatus() == OrderStatus.PENDING).forEach(order -> {
            productRepository.findById(order.getProductId()).ifPresent(product -> {
                product.setStockQuantity(product.getStockQuantity() + order.getQuantity());
                productRepository.save(product);
            });
            order.setStatus(OrderStatus.CANCELLED);
            orderRepository.save(order);
        });
    }

    private void cancelBookingPayment(Booking booking) {
        if (booking.getPaymentStatus() == PaymentStatus.PENDING) {
            booking.setPaymentStatus(PaymentStatus.FAILED);
            paymentRepository.findByBookingId(booking.getId()).ifPresent(payment -> {
                if (payment.getStatus() == PaymentStatus.PENDING) { payment.setStatus(PaymentStatus.FAILED); paymentRepository.save(payment); }
            });
            orderRepository.findByBookingId(booking.getId()).forEach(order -> {
                if (order.getPaymentStatus() == PaymentStatus.PENDING) { order.setPaymentStatus(PaymentStatus.FAILED); orderRepository.save(order); }
            });
        }
    }

    private LocalTime[] parseTimeSlot(String timeSlot) {
        String[] parts = timeSlot.split("-");
        if (parts.length != 2) {
            throw new IllegalArgumentException("Định dạng khung giờ không hợp lệ (ví dụ: 07:30 - 09:00).");
        }
        try {
            LocalTime start = LocalTime.parse(parts[0].trim(), TIME_FORMATTER);
            LocalTime end = LocalTime.parse(parts[1].trim(), TIME_FORMATTER);
            return new LocalTime[]{start, end};
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Không thể phân tích khung giờ: " + timeSlot);
        }
    }
}
