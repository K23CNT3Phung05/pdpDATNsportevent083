package sportevent083.DANTsportevent083.booking.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.dto.BookingCreateRequest;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.Duration;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class BookingService {

    private final BookingRepository bookingRepository;
    private final VenueRepository venueRepository;
    private final UserRepository userRepository;

    public BookingService(BookingRepository bookingRepository, VenueRepository venueRepository, UserRepository userRepository) {
        this.bookingRepository = bookingRepository;
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
    }

    // 1. Tạo lịch đặt sân mới (Có check trùng giờ và tính tiền tự động)
    @Transactional
    public BookingResponse createBooking(String userEmail, BookingCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Venue venue = venueRepository.findById(request.venueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + request.venueId()));

        // Kiểm tra giờ bắt đầu phải trước giờ kết thúc
        if (!request.startTime().isBefore(request.endTime())) {
            throw new IllegalArgumentException("Giờ bắt đầu phải trước giờ kết thúc.");
        }

        // Kiểm tra xem khung giờ này đã bị ai đặt trước đó chưa (loại trừ các đơn đã CANCELLED)
        boolean isConflict = bookingRepository.existsByVenueIdAndBookingDateAndStatusNotAndStartTimeLessThanAndEndTimeGreaterThan(
                venue.getId(),
                request.bookingDate(),
                BookingStatus.CANCELLED,
                request.endTime(),
                request.startTime()
        );

        if (isConflict) {
            throw new IllegalStateException("Khung giờ này đã có người đặt lịch. Vui lòng chọn khung giờ khác.");
        }

        // Tính tổng tiền tự động dựa trên số giờ đặt và đơn giá của sân
        long hours = Duration.between(request.startTime(), request.endTime()).toHours();
        if (hours <= 0) {
            hours = 1; // Tối thiểu tính 1 giờ
        }
        double totalPrice = hours * venue.getPricePerHour();

        Booking booking = new Booking();
        booking.setUserId(user.getId());
        booking.setVenueId(venue.getId());
        booking.setBookingDate(request.bookingDate());
        booking.setStartTime(request.startTime());
        booking.setEndTime(request.endTime());
        booking.setTotalPrice(totalPrice);
        booking.setStatus(BookingStatus.PENDING);

        Booking savedBooking = bookingRepository.save(booking);
        return BookingResponse.from(savedBooking, venue.getName());
    }

    // 2. Lấy danh sách lịch đặt sân của cá nhân đang đăng nhập
    public List<BookingResponse> getMyBookings(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        List<Booking> bookings = bookingRepository.findByUserId(user.getId());

        return bookings.stream().map(booking -> {
            String venueName = venueRepository.findById(booking.getVenueId())
                    .map(Venue::getName)
                    .orElse("Sân thể thao không xác định");
            return BookingResponse.from(booking, venueName);
        }).collect(Collectors.toList());
    }

    // 3. Hủy lịch đặt sân
    @Transactional
    public BookingResponse cancelBooking(Long bookingId, String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch đặt sân với ID: " + bookingId));

        if (!booking.getUserId().equals(user.getId())) {
            throw new SecurityException("Bạn không có quyền hủy lịch đặt sân này.");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalStateException("Lịch đặt này đã bị hủy trước đó.");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        Booking updatedBooking = bookingRepository.save(booking);

        String venueName = venueRepository.findById(updatedBooking.getVenueId())
                .map(Venue::getName)
                .orElse("Sân thể thao không xác định");

        return BookingResponse.from(updatedBooking, venueName);
    }
}