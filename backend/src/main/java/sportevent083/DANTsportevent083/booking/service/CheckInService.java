package sportevent083.DANTsportevent083.booking.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.payment.repository.PaymentRepository;
import sportevent083.DANTsportevent083.shop.dto.OrderResponse;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * Counter check-in: the customer shows the QR code of a booking (it encodes the booking code)
 * and the court owner scans it or types the code to record that the customer has arrived.
 */
@Service
public class CheckInService {

    /** How early before the start time a customer may check in. */
    public static final int EARLY_MINUTES = 60;
    /** Prefix the customer's QR code carries before the booking code. */
    public static final String QR_PREFIX = "SE083:CHECKIN:";

    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DM = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final BookingRepository bookingRepository;
    private final VenueRepository venueRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final NotificationService notificationService;

    public CheckInService(BookingRepository bookingRepository, VenueRepository venueRepository,
                          UserRepository userRepository, PaymentRepository paymentRepository,
                          OrderRepository orderRepository, NotificationService notificationService) {
        this.bookingRepository = bookingRepository;
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
    }

    /**
     * Result of looking up a scanned code before confirming.
     * problem is why check-in is refused (null when allowed); warning is a note the owner should see.
     */
    public record Lookup(BookingResponse booking, boolean canCheckIn, String problem, String warning) {}

    @Transactional
    public Lookup lookup(String ownerEmail, String rawCode) {
        Target t = find(ownerEmail, rawCode);
        String problem = problem(t.booking(), LocalDateTime.now());
        return new Lookup(response(t.booking(), t.venue()), problem == null, problem, warning(t.booking()));
    }

    @Transactional
    // CN: Xu ly check-in: tim lich theo ma QR, kiem tra gio, danh dau khach da den, thu tien
    public BookingResponse checkIn(String ownerEmail, String rawCode, boolean collectPayment) {
        Target t = find(ownerEmail, rawCode);
        Booking booking = t.booking();
        LocalDateTime now = LocalDateTime.now();
        String problem = problem(booking, now);
        if (problem != null) throw new IllegalStateException(problem);

        boolean confirmedNow = booking.getStatus() == BookingStatus.PENDING;
        if (confirmedNow) {
            booking.setStatus(BookingStatus.CONFIRMED);
            booking.setHoldUntil(null); // the customer is here: the online-deposit hold no longer applies
        }
        booking.setCheckedInAt(now);
        boolean paidNow = collectPayment && booking.getPaymentStatus() != PaymentStatus.SUCCESS;
        double collected = Math.max(0, booking.getTotalPrice() - booking.paidOrZero());
        if (paidNow) markPaid(booking);
        Booking saved = bookingRepository.save(booking);

        String msg = "Bạn đã check-in tại " + t.venue().getName() + " lúc " + now.format(HM)
                + " cho khung giờ " + booking.getTimeSlot() + ". Chúc bạn chơi vui!";
        if (paidNow) msg += " Quầy đã xác nhận thanh toán " + Math.round(collected) + " ₫.";
        if (!booking.isWalkInBooking()) notificationService.notifyUser(booking.getUserId(), "Check-in thành công", msg, "BOOKING");
        return response(saved, t.venue());
    }

    /** Undo a check-in recorded by mistake: only today, only before the booking is completed. Payment stays as recorded. */
    @Transactional
    public BookingResponse undoCheckIn(String ownerEmail, Long bookingId) {
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));
        String notFound = "Không tìm thấy lịch đặt tại các sân của bạn.";
        Booking booking = bookingRepository.findById(bookingId).orElseThrow(() -> new IllegalArgumentException(notFound));
        Venue venue = venueRepository.findById(booking.getVenueId()).orElseThrow(() -> new IllegalArgumentException(notFound));
        if (!venue.getOwnerId().equals(owner.getId())) throw new IllegalArgumentException(notFound);
        if (booking.getCheckedInAt() == null) throw new IllegalStateException("Lịch này chưa check-in.");
        if (booking.getStatus() == BookingStatus.COMPLETED) throw new IllegalStateException("Lịch đã hoàn tất, không thể hủy check-in.");
        if (!booking.getBookingDate().equals(LocalDateTime.now().toLocalDate()))
            throw new IllegalStateException("Chỉ hủy được check-in trong ngày chơi.");
        booking.setCheckedInAt(null);
        return response(bookingRepository.save(booking), venue);
    }

    /** Takes the booking code out of what the scanner read: a bare code or the SE083 QR payload. */
    static String normalize(String raw) {
        if (raw == null) return "";
        String s = raw.trim().toUpperCase(Locale.ROOT);
        if (s.startsWith(QR_PREFIX)) s = s.substring(QR_PREFIX.length());
        return s.replaceAll("[^A-Z0-9-]", "");
    }

    private record Target(Booking booking, Venue venue) {}

    private Target find(String ownerEmail, String rawCode) {
        String code = normalize(rawCode);
        if (code.length() < 4) throw new IllegalArgumentException("Mã check-in không hợp lệ. Mã lịch có dạng SE-XXXX.");
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin tài khoản."));
        String notFound = "Không tìm thấy lịch đặt " + code + " tại các sân của bạn.";
        Booking booking = bookingRepository.findByBookingCodeIgnoreCase(code)
                .orElseThrow(() -> new IllegalArgumentException(notFound));
        Venue venue = venueRepository.findById(booking.getVenueId())
                .orElseThrow(() -> new IllegalArgumentException(notFound));
        // Another owner's booking reads as "not found" so codes cannot be probed across venues.
        if (!venue.getOwnerId().equals(owner.getId())) throw new IllegalArgumentException(notFound);
        return new Target(booking, venue);
    }

    static String problem(Booking b, LocalDateTime now) {
        if (b.getCheckedInAt() != null)
            return "Khách đã check-in lúc " + b.getCheckedInAt().format(HM) + " ngày " + b.getCheckedInAt().format(DM) + ".";
        if (b.getStatus() == BookingStatus.CANCELLED) return "Lịch này đã bị hủy, không thể check-in.";
        if (b.getStatus() == BookingStatus.COMPLETED) return "Lịch này đã hoàn tất.";
        if (!b.getBookingDate().equals(now.toLocalDate()))
            return "Lịch này vào ngày " + b.getBookingDate().format(DM) + ", không phải hôm nay.";
        LocalDateTime start = LocalDateTime.of(b.getBookingDate(), b.getStartTime());
        LocalDateTime end = LocalDateTime.of(b.getBookingDate(), b.getEndTime());
        if (now.isBefore(start.minusMinutes(EARLY_MINUTES)))
            return "Còn sớm: chỉ check-in từ " + start.minusMinutes(EARLY_MINUTES).format(HM)
                    + " (" + EARLY_MINUTES + " phút trước giờ chơi " + start.format(HM) + ").";
        if (now.isAfter(end)) return "Đã quá giờ chơi (kết thúc lúc " + end.format(HM) + ").";
        return null;
    }

    private static String warning(Booking b) {
        if (b.getCheckedInAt() != null || b.getStatus() == BookingStatus.CANCELLED || b.getStatus() == BookingStatus.COMPLETED) return null;
        if (b.getStatus() == BookingStatus.PENDING && b.depositOrZero() > 0 && b.paidOrZero() <= 0)
            return "Khách chưa chuyển cọc " + Math.round(b.depositOrZero()) + " ₫. Check-in sẽ giữ lịch — hãy thu đủ "
                    + Math.round(b.getTotalPrice()) + " ₫ tại quầy.";
        if (b.getStatus() == BookingStatus.PENDING) return "Lịch đang chờ xác nhận: check-in sẽ xác nhận lịch luôn.";
        if (b.getPaymentStatus() != PaymentStatus.SUCCESS) {
            double left = Math.max(0, b.getTotalPrice() - b.paidOrZero());
            return (b.paidOrZero() > 0 ? "Khách đã cọc " + Math.round(b.paidOrZero()) + " ₫, còn thu " : "Khách chưa thanh toán ")
                    + Math.round(left) + " ₫.";
        }
        return null;
    }

    private void markPaid(Booking booking) {
        booking.setPaymentStatus(PaymentStatus.SUCCESS);
        booking.setPaidAmount(booking.getTotalPrice());
        paymentRepository.findByBookingId(booking.getId()).ifPresent(p -> {
            p.setStatus(PaymentStatus.SUCCESS);
            paymentRepository.save(p);
        });
        orderRepository.findByBookingId(booking.getId()).forEach(order -> {
            order.setPaymentStatus(PaymentStatus.SUCCESS);
            orderRepository.save(order);
        });
    }

    private BookingResponse response(Booking booking, Venue venue) {
        List<OrderResponse> items = orderRepository.findByBookingId(booking.getId()).stream().map(OrderResponse::from).toList();
        double shopTotal = items.stream().mapToDouble(i -> i.totalAmount() == null ? 0 : i.totalAmount()).sum();
        return BookingResponse.from(booking, venue, null, booking.getTotalPrice() - shopTotal, items);
    }
}
