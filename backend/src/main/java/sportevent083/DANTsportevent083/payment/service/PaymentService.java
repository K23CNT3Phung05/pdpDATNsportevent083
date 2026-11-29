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
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;

    public PaymentService(PaymentRepository paymentRepository, UserRepository userRepository, BookingRepository bookingRepository) {
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.bookingRepository = bookingRepository;
    }

    // 1. Khởi tạo giao dịch thanh toán cho lịch đặt sân
    @Transactional
    public PaymentResponse createPayment(String userEmail, PaymentCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Booking booking = bookingRepository.findById(request.bookingId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + request.bookingId()));

        if (!booking.getUserId().equals(user.getId())) {
            throw new SecurityException("Bạn không có quyền thanh toán cho lịch đặt sân này.");
        }

        // Tạo mã giao dịch ngẫu nhiên độc nhất
        String transactionCode = "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Payment payment = new Payment();
        payment.setUserId(user.getId());
        payment.setBookingId(booking.getId());
        payment.setAmount(request.amount());
        payment.setPaymentMethod(request.paymentMethod());

        // Nếu chọn thanh toán tiền mặt thì để PENDING/SUCCESS tùy nghiệp vụ, nếu chuyển khoản/online giả lập thành công ngay
        if (request.paymentMethod() == PaymentMethod.CASH) {
            payment.setStatus(PaymentStatus.PENDING);
        } else {
            payment.setStatus(PaymentStatus.SUCCESS);
            // Cập nhật luôn trạng thái của booking thành CONFIRMED khi thanh toán online thành công
            booking.setStatus(BookingStatus.CONFIRMED);
            bookingRepository.save(booking);
        }

        payment.setTransactionCode(transactionCode);

        Payment savedPayment = paymentRepository.save(payment);
        return PaymentResponse.from(savedPayment);
    }

    // 2. Lấy lịch sử giao dịch của cá nhân
    public List<PaymentResponse> getMyPayments(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        return paymentRepository.findByUserId(user.getId())
                .stream()
                .map(PaymentResponse::from)
                .collect(Collectors.toList());
    }

    // 3. Xem chi tiết giao dịch theo ID
    public PaymentResponse getPaymentById(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giao dịch thanh toán với ID: " + paymentId));
        return PaymentResponse.from(payment);
    }
}