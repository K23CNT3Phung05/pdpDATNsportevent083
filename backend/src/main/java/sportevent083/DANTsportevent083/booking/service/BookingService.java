package sportevent083.DANTsportevent083.booking.service;

import jakarta.annotation.PostConstruct;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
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
import sportevent083.DANTsportevent083.payment.service.VietQr;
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
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.Quote;
import sportevent083.DANTsportevent083.promotion.entity.UserVoucher;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;
import sportevent083.DANTsportevent083.promotion.service.PricingService;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

// CN: Nghiệp vụ đặt sân: kiểm tra trùng giờ, tính giá theo khung giờ, áp voucher, hủy, hoàn tất, cộng điểm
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
    private final PricingService pricingService;
    private final LoyaltyService loyaltyService;

    public BookingService(BookingRepository bookingRepository,
                          VenueRepository venueRepository,
                          UserRepository userRepository,
                          PaymentRepository paymentRepository,
                          ProductRepository productRepository,
                          OrderRepository orderRepository,
                          NotificationService notificationService,
                          PricingService pricingService,
                          LoyaltyService loyaltyService) {
        this.bookingRepository = bookingRepository;
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
        this.pricingService = pricingService;
        this.loyaltyService = loyaltyService;
    }

    @Value("${app.booking.cancel-before-hours:3}")
    private int cancelBeforeHours;

    @Value("${app.booking.reminder-minutes:120}")
    private int reminderMinutes;

    @Value("${app.booking.max-repeat-weeks:8}")
    private int maxRepeatWeeks;

    /** Minutes a slot is held while the customer transfers the deposit. */
    @Value("${app.booking.hold-minutes:10}")
    private int holdMinutes;

    @org.springframework.beans.factory.annotation.Autowired
    private CourtCalendar courtCalendar;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.common.service.MailService mailService;

    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.context.ApplicationEventPublisher events;

    @org.springframework.beans.factory.annotation.Autowired
    private sportevent083.DANTsportevent083.booking.repository.BookingLogRepository bookingLogRepository;

    public record LogEntry(Long id, String action, String detail, String actorName, java.time.LocalDateTime createdAt) { }

    /** Booking history, readable by the customer who booked, the venue owner or an admin. */
    public List<LogEntry> getLogs(Long bookingId, String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = venueRepository.findById(booking.getVenueId()).orElse(null);
        boolean allowed = booking.getUserId().equals(user.getId()) || user.getRole() == UserRole.ADMIN
                || (venue != null && user.getId().equals(venue.getOwnerId()));
        if (!allowed) throw new SecurityException("Bạn không xem được nhật ký của lịch này.");
        return bookingLogRepository.findByBookingIdOrderByCreatedAtAscIdAsc(bookingId).stream()
                .map(l -> new LogEntry(l.getId(), l.getAction(), l.getDetail(), l.getActorName(), l.getCreatedAt()))
                .toList();
    }

    /**
     * The bill of one booking: court fee, items ordered with the booking and items the counter brought during play,
     * with what is paid and what is still due.
     */
    public record Invoice(String invoiceNo, BookingResponse booking, List<OrderResponse> items,
                          double courtAmount, double itemsAmount, double total, double paid, double due,
                          java.time.LocalDateTime issuedAt) { }

    // CN: Hoa don cua mot lich dat: tien san + mon quay (dat kem va goi them luc choi), da tra, con lai
    public Invoice getInvoice(Long bookingId, String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = venueRepository.findById(booking.getVenueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân liên quan."));
        boolean allowed = booking.getUserId().equals(user.getId()) || user.getRole() == UserRole.ADMIN
                || user.getId().equals(venue.getOwnerId());
        if (!allowed) throw new SecurityException("Bạn không xem được hóa đơn của lịch này.");

        BookingResponse info = bookingResponse(booking, venue);
        // Items ordered with the booking are inside its total; items the counter brought to the court are billed on their own.
        List<OrderResponse> served = orderRepository.findByServedBookingId(bookingId).stream()
                .filter(o -> !bookingId.equals(o.getBookingId()) && o.getStatus() != OrderStatus.CANCELLED)
                .map(OrderResponse::from).toList();
        List<OrderResponse> items = new java.util.ArrayList<>(info.shopOrders() == null ? List.of()
                : info.shopOrders().stream().filter(o -> o.status() != OrderStatus.CANCELLED).toList());
        items.addAll(served);

        boolean cancelled = booking.getStatus() == BookingStatus.CANCELLED;
        double bookingTotal = cancelled ? 0 : booking.getTotalPrice();
        double bookingPaid = booking.getPaymentStatus() == PaymentStatus.SUCCESS ? booking.getTotalPrice() : booking.paidOrZero();
        double servedTotal = served.stream().mapToDouble(o -> o.totalAmount() == null ? 0 : o.totalAmount()).sum();
        double servedPaid = served.stream().filter(o -> o.paymentStatus() == PaymentStatus.SUCCESS)
                .mapToDouble(o -> o.totalAmount() == null ? 0 : o.totalAmount()).sum();
        double court = info.courtPrice() == null ? bookingTotal : (cancelled ? 0 : info.courtPrice());
        double itemsAmount = items.stream().mapToDouble(o -> o.totalAmount() == null ? 0 : o.totalAmount()).sum();
        double total = bookingTotal + servedTotal;
        double paid = bookingPaid + servedPaid;
        return new Invoice("HD-" + booking.getBookingCode(), info, items, court, itemsAmount, total, paid,
                Math.max(0, total - paid), java.time.LocalDateTime.now());
    }

    /** Published after a booking is cancelled so features built on it (pickup games) can react. */
    public record BookingCancelled(Long bookingId, String reason) { }

    static String money(double v) {
        return String.format("%,.0f", v).replace(',', '.') + "đ";
    }

    @PostConstruct
    void exposeCancelPolicy() {
        BookingResponse.cancelBeforeHours = cancelBeforeHours;
    }

    /**
     * Weekly recurring booking ("lịch cố định"): the same slot on the same weekday for N weeks.
     * All weeks are booked together or none (one conflict rolls the whole series back).
     * The voucher and counter items apply to the first booking only.
     */
    @Transactional
    // CN: Xu ly dat lich co dinh hang tuan (tao nhieu lich lien tiep)
    public List<BookingResponse> createRecurring(String userEmail, BookingCreateRequest request) {
        int weeks = request.repeatWeeks() == null ? 1 : request.repeatWeeks();
        if (weeks < 2 || weeks > maxRepeatWeeks) {
            throw new IllegalArgumentException("Lịch cố định đặt từ 2 đến " + maxRepeatWeeks + " tuần.");
        }
        String series = "LCD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        List<BookingResponse> created = new java.util.ArrayList<>();
        for (int i = 0; i < weeks; i++) {
            LocalDate date = request.bookingDate().plusWeeks(i);
            BookingCreateRequest weekRequest = i == 0 ? request : request.onDate(date);
            try {
                created.add(createBooking(userEmail, weekRequest, series));
            } catch (IllegalStateException | IllegalArgumentException e) {
                throw new IllegalStateException("Tuần " + (i + 1) + " (" + date.format(DateTimeFormatter.ofPattern("dd/MM")) + "): " + e.getMessage());
            }
        }
        BookingResponse first = created.get(0);
        Venue venue = venueRepository.findById(first.venueId()).orElseThrow();
        double deposit = created.stream().mapToDouble(b -> b.depositAmount() == null ? 0 : b.depositAmount()).sum();
        String what = weeks + " tuần, " + first.timeSlot() + " từ " + first.bookingDate().format(DateTimeFormatter.ofPattern("dd/MM"));
        if (deposit > 0) {
            notificationService.notifyUser(venue.getOwnerId(), "Lịch cố định đang chờ cọc",
                    first.customerName() + " giữ " + what + " tại " + venue.getName() + ", đang chuyển cọc " + money(deposit) + ".", "BOOKING");
            notificationService.notifyUser(first.userId(), "Giữ chỗ " + holdMinutes + " phút — hãy chuyển cọc",
                    "Lịch cố định " + series + " (" + what + ") cần chuyển cọc " + money(deposit) + " bằng một mã VietQR trong mục Lịch của tôi.", "PAYMENT");
        } else {
            notificationService.notifyUser(first.userId(), "Đặt lịch cố định thành công",
                    "Sân " + venue.getName() + " đã giữ " + what + " cho bạn. Mã chuỗi lịch " + series + ".", "BOOKING");
        }
        return created;
    }

    /**
     * Background clean-up: holds whose deposit never arrived are released after the hold time, and pending
     * bookings nobody confirmed before they started are cancelled.
     */
    @Transactional
    public int expireUnconfirmed() {
        LocalDate today = LocalDate.now();
        java.time.LocalDateTime nowAt = java.time.LocalDateTime.now();
        int count = 0;
        for (Booking b : bookingRepository.findByStatus(BookingStatus.PENDING)) {
            java.time.LocalDateTime start = java.time.LocalDateTime.of(b.getBookingDate(), b.getStartTime());
            boolean holdOver = b.getHoldUntil() != null && b.getTransferClaimedAt() == null && nowAt.isAfter(b.getHoldUntil());
            boolean started = !nowAt.isBefore(start);
            if (!holdOver && !started) continue;
            String reason;
            String message;
            if (holdOver) {
                reason = "Tự hủy: hết " + holdMinutes + " phút giữ chỗ mà chưa chuyển cọc";
                message = "Lịch " + b.getBookingCode() + " đã hết thời gian giữ chỗ vì chưa chuyển cọc, khung giờ đã được mở lại.";
            } else if (b.getTransferClaimedAt() != null) {
                reason = "Tự hủy: chủ sân chưa xác nhận tiền cọc trước giờ chơi";
                message = "Lịch " + b.getBookingCode() + " tự hủy vì chủ sân chưa xác nhận tiền cọc trước giờ chơi. Nếu bạn đã chuyển khoản, hãy liên hệ chủ sân để được hoàn tiền.";
                Venue venue = venueRepository.findById(b.getVenueId()).orElse(null);
                if (venue != null) notificationService.notifyUser(venue.getOwnerId(), "Lịch chờ cọc đã tự hủy",
                        "Lịch " + b.getBookingCode() + " của " + b.getCustomerName() + " (" + b.getCustomerPhone() + ") báo đã chuyển cọc "
                                + money(b.depositOrZero()) + " nhưng chưa được xác nhận. Kiểm tra tài khoản và hoàn tiền nếu đã nhận.", "PAYMENT");
            } else {
                reason = "Tự hủy do chủ sân chưa xác nhận trước giờ chơi";
                message = "Lịch " + b.getBookingCode() + " chưa được chủ sân xác nhận trước giờ chơi nên đã tự hủy. Voucher (nếu có) đã được hoàn lại.";
            }
            b.setStatus(BookingStatus.CANCELLED);
            b.setCancelReason(reason);
            b.setHoldUntil(null);
            cancelBookingPayment(b);
            cancelLinkedShopOrders(b.getId());
            loyaltyService.releaseForBooking(b.getId());
            bookingRepository.save(b);
            notificationService.notifyUser(b.getUserId(), "Lịch đặt đã tự hủy", message, "BOOKING");
            events.publishEvent(new BookingCancelled(b.getId(), reason));
            count++;
        }
        return count;
    }

    /* ------------------------------------------------------------------ deposit by transfer */

    /** The bookings paid together: a whole weekly series shares one transfer, otherwise just the booking. */
    private List<Booking> paymentGroup(Booking booking) {
        if (booking.getSeriesCode() == null) return List.of(booking);
        return bookingRepository.findBySeriesCode(booking.getSeriesCode()).stream()
                .filter(b -> b.getStatus() != BookingStatus.CANCELLED).toList();
    }

    private static boolean awaitingDeposit(Booking b) {
        return b.getStatus() == BookingStatus.PENDING && b.depositOrZero() > 0 && b.paidOrZero() + 0.5 < b.depositOrZero();
    }

    /**
     * What the customer needs to transfer: owner's bank account, exact amount and the transfer content, plus the
     * VietQR payload. Only the customer who made the booking, the venue owner or an admin can see it.
     */
    public sportevent083.DANTsportevent083.payment.dto.TransferInfo transferInfo(Long bookingId, String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        boolean allowed = booking.getUserId().equals(user.getId()) || venue.getOwnerId().equals(user.getId()) || user.getRole() == UserRole.ADMIN;
        if (!allowed) throw new SecurityException("Bạn không xem được thông tin thanh toán của lịch này.");
        User owner = userRepository.findById(venue.getOwnerId()).orElse(null);
        if (!VietQr.hasBankAccount(owner)) throw new IllegalStateException("Sân này chưa nhận chuyển khoản trực tuyến.");
        List<Booking> group = paymentGroup(booking);
        double amount = group.stream().filter(BookingService::awaitingDeposit)
                .mapToDouble(b -> b.depositOrZero() - b.paidOrZero()).sum();
        if (amount <= 0) {
            // Nothing held: the rest of a booking can still be transferred before playing.
            amount = booking.getStatus() == BookingStatus.CANCELLED || booking.getPaymentStatus() == PaymentStatus.SUCCESS
                    ? 0 : Math.max(0, booking.getTotalPrice() - booking.paidOrZero());
        }
        String content = VietQr.transferContent(booking.getSeriesCode() != null ? booking.getSeriesCode() : booking.getBookingCode());
        long rounded = Math.round(amount);
        return new sportevent083.DANTsportevent083.payment.dto.TransferInfo(
                booking.getId(), booking.getBookingCode(), booking.getSeriesCode(), group.size(), rounded,
                owner.getBankBin(), VietQr.bankName(owner.getBankBin()), owner.getBankAccountNo(), owner.getBankAccountName(),
                content, rounded > 0 ? VietQr.payload(owner.getBankBin(), owner.getBankAccountNo(), rounded, content) : null,
                booking.getHoldUntil(), booking.getTransferClaimedAt(), BookingResponse.paymentStage(booking), venue.getName());
    }

    /** Customer: "I have transferred". The slot stays held until the owner checks the account. */
    @Transactional
    // CN: Xu ly khach bao da chuyen coc
    public BookingResponse claimTransfer(Long bookingId, String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        if (!booking.getUserId().equals(user.getId())) throw new SecurityException("Đây không phải lịch của bạn.");
        if (!awaitingDeposit(booking)) throw new IllegalStateException("Lịch này không còn chờ chuyển cọc.");
        if (booking.getHoldUntil() != null && java.time.LocalDateTime.now().isAfter(booking.getHoldUntil()) && booking.getTransferClaimedAt() == null) {
            throw new IllegalStateException("Đã hết thời gian giữ chỗ. Nếu bạn vừa chuyển khoản, hãy liên hệ chủ sân.");
        }
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow();
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        double amount = 0;
        for (Booking b : paymentGroup(booking)) {
            if (!awaitingDeposit(b) || b.getTransferClaimedAt() != null) continue;
            b.setTransferClaimedAt(now);
            amount += b.depositOrZero() - b.paidOrZero();
            bookingRepository.save(b);
        }
        notificationService.notifyUser(venue.getOwnerId(), "Khách báo đã chuyển cọc 💸",
                booking.getCustomerName() + " báo đã chuyển " + money(amount) + " cho lịch " + booking.getBookingCode()
                        + " (nội dung \"" + VietQr.transferContent(booking.getSeriesCode() != null ? booking.getSeriesCode() : booking.getBookingCode())
                        + "\"). Kiểm tra tài khoản rồi bấm Xác nhận đã nhận cọc.", "PAYMENT");
        return bookingResponse(bookingRepository.findById(bookingId).orElseThrow(), venue);
    }

    /** Owner: the deposit is in the account. The held booking(s) become confirmed. */
    @Transactional
    // CN: Xu ly chu san xac nhan da nhan coc
    public BookingResponse confirmDeposit(Long bookingId, String email) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = ownerVenue(booking, email);
        if (!awaitingDeposit(booking)) throw new IllegalStateException("Lịch này không còn chờ tiền cọc.");
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        double amount = 0;
        for (Booking b : paymentGroup(booking)) {
            if (!awaitingDeposit(b)) continue;
            double due = b.depositOrZero() - b.paidOrZero();
            amount += due;
            b.setPaidAmount(b.paidOrZero() + due);
            b.setDepositConfirmedAt(now);
            b.setHoldUntil(null);
            b.setStatus(BookingStatus.CONFIRMED);
            if (b.paidOrZero() + 0.5 >= b.getTotalPrice()) setPaid(b, PaymentStatus.SUCCESS);
            bookingRepository.save(b);
        }
        notificationService.notifyUser(booking.getUserId(), "Đã nhận tiền cọc — lịch đã xác nhận ✅",
                venue.getName() + " đã nhận " + money(amount) + " cho lịch " + booking.getBookingCode() + ". Hẹn gặp bạn ở sân!", "PAYMENT");
        Booking saved = bookingRepository.findById(bookingId).orElseThrow();
        mailService.bookingConfirmed(saved, venue);
        return bookingResponse(saved, venue);
    }

    /** Bank notice: money with this booking's transfer content arrived. Confirms the held deposit when the amount covers it. */
    @Transactional
    // CN: Ngan hang bao co: tu xac nhan tien coc dat san
    public boolean settleBookingByBank(String compactCode, long amount) {
        Booking booking = bookingRepository.findAll().stream()
                .filter(b -> (b.getBookingCode() != null && b.getBookingCode().replaceAll("[^A-Za-z0-9]", "").equalsIgnoreCase(compactCode))
                        || (b.getSeriesCode() != null && b.getSeriesCode().replaceAll("[^A-Za-z0-9]", "").equalsIgnoreCase(compactCode)))
                .findFirst().orElse(null);
        if (booking == null) return false;
        double due = paymentGroup(booking).stream().filter(BookingService::awaitingDeposit).mapToDouble(b -> b.depositOrZero() - b.paidOrZero()).sum();
        if (due <= 0 || amount + 0.5 < due) return false;
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow();
        User owner = userRepository.findById(venue.getOwnerId()).orElseThrow();
        confirmDeposit(booking.getId(), owner.getEmail());
        notificationService.notifyUser(owner.getId(), "Tiền cọc đã vào tài khoản", "Ngân hàng báo có " + amount + "đ cho lịch " + booking.getBookingCode() + ", lịch đã tự xác nhận.", "PAYMENT");
        return true;
    }

    /* ------------------------------------------------------------------ online payment (VNPay) */

    /** What an online payment for this booking covers now: the held deposit(s), otherwise the rest of the price. */
    public double onlineDue(Booking booking) {
        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.COMPLETED
                || booking.getPaymentStatus() == PaymentStatus.SUCCESS) return 0;
        double deposits = paymentGroup(booking).stream().filter(BookingService::awaitingDeposit)
                .mapToDouble(b -> b.depositOrZero() - b.paidOrZero()).sum();
        if (deposits > 0.5) return deposits;
        return Math.max(0, booking.getTotalPrice() - booking.paidOrZero());
    }

    /** The booking a customer may pay online, with the amount due (only their own, still open). */
    public Booking requireOnlinePayable(Long bookingId, String email) {
        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        if (!booking.getUserId().equals(user.getId())) throw new SecurityException("Đây không phải lịch của bạn.");
        if (onlineDue(booking) < 1) throw new IllegalStateException("Lịch này không còn khoản cần thanh toán.");
        return booking;
    }

    public java.util.Optional<Booking> findByCode(String bookingCode) {
        return bookingRepository.findByBookingCodeIgnoreCase(bookingCode);
    }

    /**
     * A verified gateway payment arrived. Applies it once: a second call for money already recorded changes nothing
     * and returns false. The amount must equal what was due when the payment was created.
     */
    @Transactional
    public boolean applyOnlinePayment(Long bookingId, double amount, PaymentMethod method, String gatewayRef) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        double due = onlineDue(booking);
        if (due < 1) return false;
        if (Math.abs(due - amount) > 1) throw new IllegalStateException("Số tiền thanh toán không khớp với khoản cần trả.");
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow();
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        List<Booking> held = paymentGroup(booking).stream().filter(BookingService::awaitingDeposit).toList();
        if (!held.isEmpty()) {
            for (Booking b : held) {
                b.setPaidAmount(b.paidOrZero() + (b.depositOrZero() - b.paidOrZero()));
                b.setDepositConfirmedAt(now);
                b.setHoldUntil(null);
                b.setStatus(BookingStatus.CONFIRMED);
                b.setPaymentMethod(method);
                if (b.paidOrZero() + 0.5 >= b.getTotalPrice()) setPaid(b, PaymentStatus.SUCCESS);
                bookingRepository.save(b);
            }
        } else {
            booking.setPaidAmount(booking.getTotalPrice());
            booking.setPaymentMethod(method);
            if (booking.getStatus() == BookingStatus.PENDING) booking.setStatus(BookingStatus.CONFIRMED);
            setPaid(booking, PaymentStatus.SUCCESS);
            bookingRepository.save(booking);
        }
        paymentRepository.findByBookingId(booking.getId()).ifPresent(p -> {
            p.setPaymentMethod(method);
            if (gatewayRef != null) p.setTransactionCode(gatewayRef.length() > 60 ? gatewayRef.substring(0, 60) : gatewayRef);
            paymentRepository.save(p);
        });
        String via = method == PaymentMethod.VNPAY ? "VNPay" : String.valueOf(method);
        notificationService.notifyUser(booking.getUserId(), "Thanh toán thành công",
                "Đã nhận " + money(amount) + " qua " + via + " cho lịch " + booking.getBookingCode() + " tại " + venue.getName() + ".", "PAYMENT");
        notificationService.notifyUser(venue.getOwnerId(), "Khách đã thanh toán trực tuyến",
                booking.getCustomerName() + " đã trả " + money(amount) + " qua " + via + " cho lịch " + booking.getBookingCode() + ".", "PAYMENT");
        return true;
    }

    /** Owner: no money arrived. The hold is cancelled and the slot reopens. */
    @Transactional
    public BookingResponse rejectDeposit(Long bookingId, String email, String note) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = ownerVenue(booking, email);
        if (!awaitingDeposit(booking)) throw new IllegalStateException("Lịch này không còn chờ tiền cọc.");
        String reason = "Chủ sân chưa nhận được tiền cọc" + (note == null || note.isBlank() ? "" : ": " + note.trim());
        if (reason.length() > 250) reason = reason.substring(0, 250);
        for (Booking b : paymentGroup(booking)) {
            if (!awaitingDeposit(b)) continue;
            b.setStatus(BookingStatus.CANCELLED);
            b.setCancelReason(reason);
            b.setHoldUntil(null);
            cancelBookingPayment(b);
            cancelLinkedShopOrders(b.getId());
            loyaltyService.releaseForBooking(b.getId());
            bookingRepository.save(b);
            events.publishEvent(new BookingCancelled(b.getId(), reason));
        }
        notificationService.notifyUser(booking.getUserId(), "Lịch giữ chỗ đã bị hủy",
                "Lịch " + booking.getBookingCode() + " tại " + venue.getName() + ": " + reason
                        + ". Nếu bạn đã chuyển khoản, hãy gọi " + contactOf(venue) + " để đối soát.", "PAYMENT");
        return bookingResponse(bookingRepository.findById(bookingId).orElseThrow(), venue);
    }

    /** Owner: the money of a cancelled booking has been given back. */
    @Transactional
    public BookingResponse markRefunded(Long bookingId, String email) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân."));
        Venue venue = ownerVenue(booking, email);
        if (booking.getStatus() != BookingStatus.CANCELLED || booking.getRefundAmount() == null || booking.getRefundAmount() <= 0) {
            throw new IllegalStateException("Lịch này không có khoản cần hoàn.");
        }
        if (booking.getRefundedAt() != null) throw new IllegalStateException("Đã ghi nhận hoàn tiền trước đó.");
        booking.setRefundedAt(java.time.LocalDateTime.now());
        setPaid(booking, PaymentStatus.REFUNDED);
        Booking saved = bookingRepository.save(booking);
        notificationService.notifyUser(booking.getUserId(), "Đã hoàn tiền",
                venue.getName() + " đã hoàn " + money(booking.getRefundAmount()) + " cho lịch đã hủy " + booking.getBookingCode() + ".", "PAYMENT");
        return bookingResponse(saved, venue);
    }

    private Venue ownerVenue(Booking booking, String email) {
        User actor = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (!venue.getOwnerId().equals(actor.getId()) && actor.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Chỉ chủ sân mới xác nhận tiền của lịch này.");
        }
        return venue;
    }

    private String contactOf(Venue venue) {
        if (venue.getContactPhone() != null && !venue.getContactPhone().isBlank()) return venue.getContactPhone();
        return userRepository.findById(venue.getOwnerId()).map(User::getPhone).filter(p -> p != null && !p.isBlank()).orElse("chủ sân");
    }

    /** Booking, its payment record and its counter items all move to the same payment status. */
    private void setPaid(Booking booking, PaymentStatus status) {
        booking.setPaymentStatus(status);
        if (status == PaymentStatus.SUCCESS) booking.setPaidAmount(booking.getTotalPrice());
        paymentRepository.findByBookingId(booking.getId()).ifPresent(p -> {
            p.setStatus(status);
            paymentRepository.save(p);
        });
        orderRepository.findByBookingId(booking.getId()).forEach(order -> {
            order.setPaymentStatus(status);
            orderRepository.save(order);
        });
    }

    /** Reminder for confirmed bookings that start soon. */
    @Transactional
    public int sendReminders() {
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        java.time.LocalDateTime limit = now.plusMinutes(reminderMinutes);
        int count = 0;
        for (LocalDate day : List.of(now.toLocalDate(), now.toLocalDate().plusDays(1))) {
            for (Booking b : bookingRepository.findByStatusAndBookingDate(BookingStatus.CONFIRMED, day)) {
                java.time.LocalDateTime start = java.time.LocalDateTime.of(b.getBookingDate(), b.getStartTime());
                if (Boolean.TRUE.equals(b.getReminderSent()) || start.isBefore(now) || start.isAfter(limit)) continue;
                String venueName = venueRepository.findById(b.getVenueId()).map(Venue::getName).orElse("sân");
                notificationService.notifyUser(b.getUserId(), "Sắp đến giờ chơi ⏰", "Lịch " + b.getTimeSlot() + " hôm " + b.getBookingDate().format(DateTimeFormatter.ofPattern("dd/MM")) + " tại " + venueName + ". Nhớ đến sớm 10 phút nhé!", "BOOKING");
                b.setReminderSent(true);
                bookingRepository.save(b);
                count++;
            }
        }
        return count;
    }

    /** Price breakdown for one slot before booking: base price, time/weekend rules, voucher and points preview. */
    // CN: Tinh tien lich dat: gia theo khung gio + voucher + tien coc
    public Quote quote(String userEmail, Long venueId, LocalDate date, String slot, String voucherCode, Double shopTotal) {
        Venue venue = venueRepository.findById(venueId)
                .filter(v -> v.isActive() && v.getStatus() == VenueStatus.APPROVED)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân với ID: " + venueId));
        if (slot == null || slot.isBlank()) throw new IllegalArgumentException("Vui lòng chọn khung giờ.");
        LocalTime[] t = parseTimeSlot(slot);
        LocalDate day = date != null ? date : LocalDate.now();
        PricingService.SlotQuote q = pricingService.quote(venue, day, t[0], t[1]);
        Long userId = loyaltyService.userIdOrNull(userEmail);
        double discount = 0;
        String message = null;
        boolean applied = false;
        if (voucherCode != null && !voucherCode.isBlank()) {
            if (userId == null) {
                message = "Đăng nhập để dùng mã giảm giá.";
            } else {
                LoyaltyService.VoucherCheck check = loyaltyService.check(userId, voucherCode, q.courtPrice(), venue);
                discount = check.discount();
                message = check.message();
                applied = check.ok();
            }
        }
        double shop = shopTotal == null || shopTotal < 0 ? 0 : shopTotal;
        double total = Math.max(0, q.courtPrice() - discount) + shop;
        return new Quote(venueId, day, slot.trim(), q.basePrice(), q.percent(), q.adjustAmount(), q.rules(), q.courtPrice(),
                shop, voucherCode == null ? null : voucherCode.trim().toUpperCase(), discount, message, applied, total,
                loyaltyService.previewPoints(userId, total));
    }

    @Transactional
    // CN: Xu ly dat san: kiem tra khung gio trong, tinh gia, ap voucher, tao lich cho xac nhan
    public BookingResponse createBooking(String userEmail, BookingCreateRequest request) {
        return createBooking(userEmail, request, null);
    }

    private BookingResponse createBooking(String userEmail, BookingCreateRequest request, String seriesCode) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        // Row lock on the venue: concurrent bookings of the same venue wait here, so the conflict check below
        // always sees the booking that was saved just before and a slot can never be sold twice.
        Venue venue = venueRepository.lockById(request.venueId())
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

        // Each court of the venue is sold separately: the requested court, or the first free one.
        int courtNo = courtCalendar.pickCourt(venue, request.bookingDate(), start, end, request.courtNo());

        PricingService.SlotQuote priceQuote = pricingService.quote(venue, request.bookingDate(), start, end);
        double courtBeforeVoucher = priceQuote.courtPrice();
        UserVoucher voucher = null;
        double discount = 0;
        if (request.voucherCode() != null && !request.voucherCode().isBlank()) {
            LoyaltyService.VoucherCheck check = loyaltyService.check(user.getId(), request.voucherCode(), courtBeforeVoucher, venue);
            if (!check.ok()) throw new IllegalArgumentException(check.message());
            voucher = check.voucher();
            discount = check.discount();
        }
        double courtPrice = Math.max(0, courtBeforeVoucher - discount);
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
        // Deposit by bank transfer (VietQR). The amount is decided here, never by the client.
        User venueOwner = userRepository.findById(venue.getOwnerId()).orElse(null);
        boolean ownerTakesTransfer = VietQr.hasBankAccount(venueOwner);
        int depositPercent = ownerTakesTransfer ? venue.depositPercentOrZero() : 0;
        if (method == PaymentMethod.BANK_TRANSFER && !ownerTakesTransfer) {
            throw new IllegalStateException("Sân này chưa nhận chuyển khoản trực tuyến. Vui lòng chọn thanh toán tại sân.");
        }
        double deposit = 0;
        if (depositPercent > 0) {
            method = PaymentMethod.BANK_TRANSFER; // the venue asks every booking to hold its slot with a deposit
            deposit = Math.min(totalPrice, Math.max(1000, Math.round(courtPrice * depositPercent / 100.0 / 1000.0) * 1000.0));
        } else if (method == PaymentMethod.BANK_TRANSFER) {
            deposit = totalPrice; // the customer chose to pay everything by transfer now
        }
        if (deposit <= 0 && method == PaymentMethod.BANK_TRANSFER) {
            method = PaymentMethod.CASH; // a free booking (voucher covered it) has nothing to transfer
        }

        Booking booking = new Booking();
        booking.setBookingCode("SE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setUserId(user.getId());
        booking.setVenueId(venue.getId());
        booking.setBookingDate(request.bookingDate());
        booking.setStartTime(start);
        booking.setEndTime(end);
        booking.setTimeSlot(slotLabel.trim());
        String customerName = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.customerName(), "Họ tên người đặt");
        String customerPhone = sportevent083.DANTsportevent083.common.service.InputRules.phone(request.customerPhone(), "Số điện thoại người đặt");
        booking.setCustomerName(customerName != null ? customerName : user.getFullName());
        booking.setCustomerPhone(customerPhone != null ? customerPhone : user.getPhone());
        booking.setCustomerEmail(request.customerEmail() != null && !request.customerEmail().isBlank()
                ? request.customerEmail().trim() : user.getEmail());
        booking.setNote(request.note() != null ? request.note().trim() : null);
        booking.setTotalPrice(totalPrice);
        booking.setBasePrice(priceQuote.basePrice());
        booking.setPriceAdjustPercent(priceQuote.percent());
        booking.setPriceRulesNote(priceQuote.rules().isEmpty() ? null : String.join(", ", priceQuote.rules()));
        booking.setVoucherCode(voucher == null ? null : voucher.getCode());
        booking.setDiscountAmount(discount);
        booking.setPointsEarned(0);
        booking.setSeriesCode(seriesCode);
        booking.setReminderSent(false);
        booking.setCourtNo(courtNo);
        booking.setPaymentMethod(method);
        booking.setPaymentStatus(PaymentStatus.PENDING);
        booking.setPaidAmount(0.0);
        if (deposit > 0) {
            // Held, not yet confirmed: the slot is kept for a few minutes while the customer transfers the deposit.
            java.time.LocalDateTime startAt = java.time.LocalDateTime.of(request.bookingDate(), start);
            java.time.LocalDateTime hold = java.time.LocalDateTime.now().plusMinutes(holdMinutes);
            booking.setDepositAmount(deposit);
            booking.setHoldUntil(hold.isAfter(startAt) ? startAt : hold);
            booking.setStatus(BookingStatus.PENDING);
        } else {
            // A free slot inside the venue's opening hours is confirmed straight away: the owner does not approve
            // each booking, only watches the schedule and cancels (with a reason sent to the customer) if there is a problem.
            booking.setDepositAmount(0.0);
            booking.setStatus(BookingStatus.CONFIRMED);
        }

        Booking savedBooking = bookingRepository.save(booking);
        if (voucher != null) loyaltyService.markUsed(voucher, savedBooking.getId());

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
            order.setPhone(savedBooking.getCustomerPhone() == null ? "" : savedBooking.getCustomerPhone());
            // Where and when to bring it: the court and slot of this booking.
            order.setServedBookingId(savedBooking.getId());
            order.setServeDate(savedBooking.getBookingDate());
            order.setServeSlot(savedBooking.getTimeSlot());
            order.setCustomerName(savedBooking.getCustomerName());
            order.setCourtName(venue.courtName(savedBooking.getCourtNo()));
            order.setPaymentMethod(method);
            order.setPaymentStatus(PaymentStatus.PENDING);
            orderRepository.save(order);
        }
        String court = venue.courtList().size() > 1 ? " (" + venue.courtName(courtNo) + ")" : "";
        String when = slotLabel.trim() + court + " ngày " + request.bookingDate().format(DateTimeFormatter.ofPattern("dd/MM"));
        String noteForOwner = savedBooking.getNote() == null ? "" : " Ghi chú của khách: \"" + savedBooking.getNote() + "\".";
        if (deposit > 0) {
            if (seriesCode == null) {
                notificationService.notifyUser(venue.getOwnerId(), "Lịch mới đang chờ cọc",
                        user.getFullName() + " giữ " + when + " tại " + venue.getName() + ", đang chuyển cọc " + money(deposit) + "." + noteForOwner, "BOOKING");
                notificationService.notifyUser(user.getId(), "Giữ chỗ " + holdMinutes + " phút — hãy chuyển cọc",
                        "Sân " + venue.getName() + " đang giữ " + when + ". Quét mã VietQR trong mục Lịch của tôi để chuyển " + money(deposit)
                                + ", quá " + holdMinutes + " phút chưa chuyển lịch sẽ tự hủy.", "PAYMENT");
            }
        } else {
            notificationService.notifyUser(venue.getOwnerId(), "Có lịch đặt sân mới",
                    user.getFullName() + " đã đặt " + when + " tại " + venue.getName() + (requestedItems.isEmpty() ? "" : ", kèm món tại quầy")
                            + ". Lịch đã tự xác nhận; hủy trong mục Lịch đặt nếu sân có vấn đề." + noteForOwner, "BOOKING");
            if (seriesCode == null) {
                notificationService.notifyUser(user.getId(), "Đặt sân thành công",
                        "Sân " + venue.getName() + " đã giữ " + when + " cho bạn. Mã lịch " + savedBooking.getBookingCode() + ".", "BOOKING");
                mailService.bookingConfirmed(savedBooking, venue);
            }
        }

        return bookingResponse(savedBooking, venue);
    }

    /** A slot the owner sells to a customer who phoned or came to the counter. */
    public record WalkInRequest(Long venueId, LocalDate bookingDate, String timeSlot, Integer courtNo,
                                String customerName, String customerPhone, String note, Boolean paid) { }

    /** Several slots of one day for the same walk-in customer: all are booked, or none if one is taken. */
    @Transactional
    public List<BookingResponse> createWalkIns(String ownerEmail, WalkInRequest request, List<String> timeSlots) {
        List<String> wanted = timeSlots == null ? List.of() : timeSlots.stream()
                .filter(s -> s != null && !s.isBlank()).map(String::trim).distinct().toList();
        if (wanted.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn ít nhất một khung giờ.");
        return wanted.stream().map(slot -> createWalkIn(ownerEmail, new WalkInRequest(request.venueId(), request.bookingDate(), slot,
                request.courtNo(), request.customerName(), request.customerPhone(), request.note(), request.paid()))).toList();
    }

    /**
     * The owner books a free slot for a customer without an account (phone call, walk-in). The booking goes through the
     * same opening-hours, court and price checks as an online one, is confirmed at once, counts in the owner's revenue
     * once paid, and earns no loyalty points (there is no customer account to credit).
     */
    @Transactional
    public BookingResponse createWalkIn(String ownerEmail, WalkInRequest request) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));
        if (request == null || request.venueId() == null || request.bookingDate() == null) {
            throw new IllegalArgumentException("Vui lòng chọn sân và ngày chơi.");
        }
        String name = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.customerName(), "Tên khách");
        if (name == null) throw new IllegalArgumentException("Vui lòng nhập tên khách.");
        String phone = sportevent083.DANTsportevent083.common.service.InputRules.requirePhone(request.customerPhone(), "Số điện thoại khách");
        String note = request.note() == null ? "" : request.note().trim();
        if (note.length() > 400) throw new IllegalArgumentException("Ghi chú tối đa 400 ký tự.");

        Venue venue = venueRepository.lockById(request.venueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (!venue.getOwnerId().equals(owner.getId())) throw new SecurityException("Bạn chỉ đặt hộ khách trên sân của mình.");
        if (!venue.isActive() || venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalStateException("Sân chưa được duyệt hoặc đang ngừng kinh doanh.");
        }
        String slot = request.timeSlot() == null ? "" : request.timeSlot().trim();
        List<String> slots = java.util.Arrays.stream((venue.getSlots() == null ? Venue.DEFAULT_SLOTS : venue.getSlots()).split(","))
                .map(String::trim).filter(s -> !s.isBlank()).toList();
        if (slots.stream().noneMatch(s -> s.equalsIgnoreCase(slot))) {
            throw new IllegalArgumentException("Khung giờ này không nằm trong giờ hoạt động của sân.");
        }
        LocalTime[] t = parseTimeSlot(slot);
        if (request.bookingDate().isBefore(LocalDate.now())
                || (request.bookingDate().isEqual(LocalDate.now()) && !t[1].isAfter(LocalTime.now()))) {
            throw new IllegalArgumentException("Khung giờ đã kết thúc.");
        }
        int courtNo = courtCalendar.pickCourt(venue, request.bookingDate(), t[0], t[1], request.courtNo());
        PricingService.SlotQuote price = pricingService.quote(venue, request.bookingDate(), t[0], t[1]);
        boolean paid = Boolean.TRUE.equals(request.paid());

        Booking booking = new Booking();
        booking.setBookingCode("SE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        booking.setUserId(owner.getId());
        booking.setWalkIn(true);
        booking.setVenueId(venue.getId());
        booking.setBookingDate(request.bookingDate());
        booking.setStartTime(t[0]);
        booking.setEndTime(t[1]);
        booking.setTimeSlot(slot);
        booking.setCustomerName(name);
        booking.setCustomerPhone(phone);
        booking.setNote(note.isEmpty() ? null : note);
        booking.setTotalPrice(price.courtPrice());
        booking.setBasePrice(price.basePrice());
        booking.setPriceAdjustPercent(price.percent());
        booking.setPriceRulesNote(price.rules().isEmpty() ? null : String.join(", ", price.rules()));
        booking.setDiscountAmount(0.0);
        booking.setPointsEarned(0);
        booking.setReminderSent(true); // nobody to remind in the app
        booking.setCourtNo(courtNo);
        booking.setDepositAmount(0.0);
        booking.setPaymentMethod(PaymentMethod.CASH);
        booking.setPaymentStatus(paid ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        booking.setPaidAmount(paid ? price.courtPrice() : 0.0);
        booking.setStatus(BookingStatus.CONFIRMED);
        Booking saved = bookingRepository.save(booking);

        Payment payment = new Payment();
        payment.setUserId(owner.getId());
        payment.setBookingId(saved.getId());
        payment.setAmount(price.courtPrice());
        payment.setPaymentMethod(PaymentMethod.CASH);
        payment.setStatus(paid ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        payment.setTransactionCode("TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        paymentRepository.save(payment);
        return bookingResponse(saved, venue);
    }

    public List<BookingResponse> getMyBookings(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Map<Long, Venue> venueMap = venueRepository.findAll().stream()
                .collect(Collectors.toMap(Venue::getId, v -> v, (a, b) -> a));
        List<Booking> mine = bookingRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .filter(b -> !b.isWalkInBooking()).toList(); // slots an owner booked for walk-in customers are not their own bookings
        Map<Long, String> ownerPhones = new java.util.HashMap<>();
        userRepository.findAllById(mine.stream().map(b -> venueMap.get(b.getVenueId())).filter(java.util.Objects::nonNull)
                .map(Venue::getOwnerId).distinct().toList()).forEach(u -> ownerPhones.put(u.getId(), u.getPhone()));

        return mine
                .stream()
                .map(b -> {
                    Venue v = venueMap.get(b.getVenueId());
                    return v == null ? BookingResponse.from(b, "Sân thể thao không xác định") : bookingResponse(b, v, ownerPhones.get(v.getOwnerId()));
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
                    return v == null ? BookingResponse.from(b, "Sân thể thao") : bookingResponse(b, v, owner.getRole() == UserRole.ADMIN ? null : owner.getPhone());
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
        // A slot is "booked" for customers only when every court of the venue is taken (or the venue is closed).
        CourtCalendar.Day day = courtCalendar.day(venue, targetDate);
        return java.util.Arrays.stream(venue.getSlots() == null ? new String[0] : venue.getSlots().split(","))
                .map(String::trim).filter(s -> !s.isEmpty())
                .filter(s -> {
                    LocalTime[] t = parseTimeSlot(s);
                    return day.free(t[0], t[1]).isEmpty();
                })
                .toList();
    }

    @Transactional
    public BookingResponse cancelBooking(Long bookingId, String userEmail) {
        return cancelBooking(bookingId, userEmail, null);
    }

    /** Customer changes the note for the venue (e.g. "cần mượn bóng", "đến muộn 10 phút") while the booking is upcoming. */
    @Transactional
    public BookingResponse updateNote(Long bookingId, String userEmail, String note) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + bookingId));
        if (!booking.getUserId().equals(user.getId())) throw new SecurityException("Bạn chỉ sửa được ghi chú lịch của mình.");
        if (booking.getStatus() != BookingStatus.PENDING && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new IllegalStateException("Lịch đã hủy hoặc đã hoàn thành, không sửa ghi chú được nữa.");
        }
        if (!java.time.LocalDateTime.now().isBefore(java.time.LocalDateTime.of(booking.getBookingDate(), booking.getEndTime()))) {
            throw new IllegalStateException("Lịch đã kết thúc.");
        }
        String clean = note == null ? "" : note.trim();
        if (clean.length() > 500) throw new IllegalArgumentException("Ghi chú tối đa 500 ký tự.");
        String before = booking.getNote() == null ? "" : booking.getNote();
        booking.setNote(clean.isEmpty() ? null : clean);
        Booking saved = bookingRepository.save(booking);
        Venue venue = venueRepository.findById(booking.getVenueId()).orElse(null);
        if (venue != null && !before.equals(clean)) {
            notificationService.notifyUser(venue.getOwnerId(), "Khách cập nhật ghi chú",
                    "Lịch " + booking.getBookingCode() + " (" + booking.getTimeSlot() + " ngày " + booking.getBookingDate().format(DateTimeFormatter.ofPattern("dd/MM")) + "): "
                            + (clean.isEmpty() ? "khách đã xóa ghi chú." : "\"" + clean + "\""), "BOOKING");
        }
        return venue != null ? bookingResponse(saved, venue) : BookingResponse.from(saved, "Sân thể thao không xác định");
    }

    @Transactional
    // CN: Xu ly huy lich: kiem tra han huy, hoan voucher/coc, gui thong bao
    public BookingResponse cancelBooking(Long bookingId, String userEmail, String reason) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + bookingId));

        Venue venue = venueRepository.findById(booking.getVenueId()).orElse(null);

        boolean isOwnerOfVenue = venue != null && venue.getOwnerId().equals(user.getId());
        boolean isAdmin = user.getRole() == UserRole.ADMIN;
        boolean isCustomer = booking.getUserId().equals(user.getId()) && !booking.isWalkInBooking();
        if (!isCustomer && !isOwnerOfVenue && !isAdmin) {
            throw new SecurityException("Bạn không có quyền hủy lịch đặt sân này.");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("Lịch đặt này đã bị hủy trước đó.");
        }
        if (booking.getStatus() == BookingStatus.COMPLETED) {
            throw new IllegalStateException("Không thể hủy lịch đã hoàn thành.");
        }
        if (isCustomer && !isOwnerOfVenue && !isAdmin) {
            java.time.LocalDateTime start = java.time.LocalDateTime.of(booking.getBookingDate(), booking.getStartTime());
            java.time.LocalDateTime now = java.time.LocalDateTime.now();
            if (!now.isBefore(start)) {
                throw new IllegalStateException("Lịch đã đến giờ chơi nên không thể tự hủy.");
            }
            // Cancelling close to the start leaves the court empty and unsellable, so the customer must call the venue.
            java.time.LocalDateTime until = BookingResponse.cancellableUntil(booking);
            if (until == null || now.isAfter(until)) {
                throw new IllegalStateException("Đã quá hạn tự hủy: lịch chỉ được hủy trước giờ chơi " + cancelBeforeHours + " tiếng (đặt nhầm thì hủy trong "
                        + BookingResponse.GRACE_MINUTES + " phút sau khi đặt, chậm nhất 1 tiếng trước giờ chơi). Vui lòng liên hệ chủ sân.");
            }
        }

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setHoldUntil(null);
        String who = isCustomer ? "Khách hủy" : isOwnerOfVenue ? "Chủ sân hủy" : "Quản trị viên hủy";
        String detail = reason == null ? "" : reason.trim();
        if (detail.length() > 200) detail = detail.substring(0, 200);
        booking.setCancelReason(detail.isEmpty() ? who : who + ": " + detail);
        // Money already confirmed is owed back: cancelling inside the allowed window (or by the venue) is a full refund.
        double refund = booking.paidOrZero();
        if (refund > 0) booking.setRefundAmount(refund);
        cancelBookingPayment(booking);
        cancelLinkedShopOrders(booking.getId());
        loyaltyService.releaseForBooking(booking.getId());
        Booking updatedBooking = bookingRepository.save(booking);
        String refundNote = refund > 0 ? " Khoản đã trả " + money(refund) + " sẽ được chủ sân hoàn lại." : "";
        if (!booking.isWalkInBooking()) notificationService.notifyUser(booking.getUserId(), "Lịch đặt sân đã bị hủy", "Lịch " + booking.getBookingCode() + " tại " + (venue == null ? "sân" : venue.getName()) + " đã được hủy." + refundNote, "BOOKING");
        if (isCustomer && venue != null) notificationService.notifyUser(venue.getOwnerId(), "Khách đã hủy lịch", "Lịch " + booking.getBookingCode() + " đã được khách hủy"
                + (detail.isEmpty() ? "." : ": \"" + detail + "\".")
                + (refund > 0 ? " Cần hoàn " + money(refund) + " cho khách, sau đó bấm Đã hoàn tiền." : ""), refund > 0 ? "PAYMENT" : "BOOKING");
        events.publishEvent(new BookingCancelled(booking.getId(), booking.getCancelReason()));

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
            booking.setHoldUntil(null);
            if (request.status() == BookingStatus.CANCELLED) {
                booking.setCancelReason(actor.getRole() == UserRole.ADMIN ? "Quản trị viên hủy" : "Chủ sân hủy");
                if (booking.paidOrZero() > 0) booking.setRefundAmount(booking.paidOrZero());
                cancelBookingPayment(booking);
                cancelLinkedShopOrders(booking.getId());
                loyaltyService.releaseForBooking(booking.getId());
            }
        }
        if (request.paymentStatus() != null) {
            setPaid(booking, request.paymentStatus());
        }

        Booking saved = bookingRepository.save(booking);
        if (request.status() == BookingStatus.CANCELLED) events.publishEvent(new BookingCancelled(saved.getId(), saved.getCancelReason()));
        if (saved.isWalkInBooking()) return bookingResponse(saved, venue); // no customer account: no points, no notifications
        if (nextStatus == BookingStatus.COMPLETED && (saved.getPointsEarned() == null || saved.getPointsEarned() == 0)) {
            int awarded = loyaltyService.awardForBooking(saved);
            if (awarded > 0) {
                saved.setPointsEarned(awarded);
                saved = bookingRepository.save(saved);
            }
        }
        if (request.status() == BookingStatus.COMPLETED) {
            // After play: the bill is final, invite the customer to rate the venue.
            notificationService.notifyUser(booking.getUserId(), "Chơi xong rồi — đánh giá sân nhé",
                    "Cảm ơn bạn đã chơi tại " + venue.getName() + " (" + booking.getTimeSlot() + "). Xem hóa đơn và chấm điểm sân trong mục Lịch đặt.", "BOOKING");
        } else if (request.status() != null) {
            notificationService.notifyUser(booking.getUserId(), "Cập nhật lịch đặt sân", nextStatus == BookingStatus.CONFIRMED ? "Sân " + venue.getName() + " đã xác nhận lịch " + booking.getTimeSlot() + "." : "Lịch đặt sân tại " + venue.getName() + " đã được cập nhật: " + nextStatus + ".", "BOOKING");
        }
        if (request.paymentStatus() == PaymentStatus.SUCCESS) notificationService.notifyUser(booking.getUserId(), "Đã xác nhận thanh toán", "Khoản thanh toán " + Math.round(booking.getTotalPrice()) + " ₫ cho lịch " + booking.getBookingCode() + " đã được quầy xác nhận.", "PAYMENT");
        return bookingResponse(saved, venue);
    }

    private BookingResponse bookingResponse(Booking booking, Venue venue) {
        String ownerPhone = venue.getContactPhone() != null && !venue.getContactPhone().isBlank() ? null
                : userRepository.findById(venue.getOwnerId()).map(User::getPhone).orElse(null);
        return bookingResponse(booking, venue, ownerPhone);
    }

    private BookingResponse bookingResponse(Booking booking, Venue venue, String ownerPhone) {
        List<OrderResponse> items = orderRepository.findByBookingId(booking.getId()).stream().map(OrderResponse::from).toList();
        double shopTotal = items.stream().mapToDouble(i -> i.totalAmount() == null ? 0 : i.totalAmount()).sum();
        return BookingResponse.from(booking, venue, ownerPhone, booking.getTotalPrice() - shopTotal, items);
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
