package sportevent083.DANTsportevent083.payment.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.dto.PaymentCreateRequest;
import sportevent083.DANTsportevent083.payment.dto.PaymentResponse;
import sportevent083.DANTsportevent083.payment.entity.Payment;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.payment.repository.PaymentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

// CN: Nghiệp vụ ghi nhận và tra cứu thanh toán
@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final OrderRepository orderRepository;

    public PaymentService(PaymentRepository paymentRepository, UserRepository userRepository, BookingRepository bookingRepository, OrderRepository orderRepository) {
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional
    public PaymentResponse createPayment(String userEmail, PaymentCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Booking booking = bookingRepository.findById(request.bookingId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + request.bookingId()));

        if (!booking.getUserId().equals(user.getId())) {
            throw new SecurityException("Bạn không có quyền thanh toán cho lịch đặt sân này.");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("Không thể thanh toán cho đơn đặt sân đã hủy.");
        }
        if (booking.getStatus() == BookingStatus.COMPLETED) throw new IllegalStateException("Không thể đổi thanh toán của lịch đã hoàn tất.");
        if (request.paymentMethod() == PaymentMethod.VNPAY || request.paymentMethod() == PaymentMethod.MOMO) {
            throw new IllegalStateException("Cổng thanh toán trực tuyến chưa được cấu hình. Vui lòng chọn tiền mặt hoặc chuyển khoản.");
        }

        Payment payment = paymentRepository.findByBookingId(booking.getId()).orElseGet(Payment::new);
        if (payment.getTransactionCode() == null) {
            payment.setTransactionCode("TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        }
        payment.setUserId(user.getId());
        payment.setBookingId(booking.getId());
        payment.setAmount(booking.getTotalPrice());
        PaymentMethod method = request.paymentMethod() == null ? PaymentMethod.CASH : request.paymentMethod();
        payment.setPaymentMethod(method);

        payment.setStatus(PaymentStatus.PENDING);
        booking.setPaymentMethod(method);
        booking.setPaymentStatus(PaymentStatus.PENDING);
        bookingRepository.save(booking);
        orderRepository.findByBookingId(booking.getId()).forEach(order -> {
            order.setPaymentMethod(method);
            order.setPaymentStatus(PaymentStatus.PENDING);
            orderRepository.save(order);
        });

        Payment savedPayment = paymentRepository.save(payment);
        return PaymentResponse.from(savedPayment);
    }

    public List<PaymentResponse> getMyPayments(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        return paymentRepository.findByUserId(user.getId())
                .stream()
                .map(PaymentResponse::from)
                .collect(Collectors.toList());
    }

    public PaymentResponse getPaymentById(Long paymentId, String requesterEmail) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giao dịch thanh toán với ID: " + paymentId));
        User requester = userRepository.findByEmailIgnoreCase(requesterEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        if (!payment.getUserId().equals(requester.getId()) && requester.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền xem giao dịch này.");
        }
        return PaymentResponse.from(payment);
    }
}
