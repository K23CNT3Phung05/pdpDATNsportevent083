package sportevent083.DANTsportevent083.venue.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewRequest;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewResponse;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueReview;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueReviewRepository;

import java.util.List;

@Service
public class VenueReviewService {
    private final VenueReviewRepository reviewRepository;
    private final UserRepository userRepository;
    private final VenueRepository venueRepository;
    private final BookingRepository bookingRepository;

    public VenueReviewService(VenueReviewRepository reviewRepository, UserRepository userRepository,
                              VenueRepository venueRepository, BookingRepository bookingRepository) {
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
        this.venueRepository = venueRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<VenueReviewResponse> getVenueReviews(Long venueId) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        return reviewRepository.findByVenueIdOrderByCreatedAtDesc(venueId).stream()
                .map(review -> VenueReviewResponse.from(review, venue.getName(), displayName(review.getUserId())))
                .toList();
    }

    public List<VenueReviewResponse> getMyReviews(String email) {
        User user = findUser(email);
        return reviewRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(review -> {
                    String venueName = venueRepository.findById(review.getVenueId())
                            .map(Venue::getName).orElse("Sân đã lưu trữ");
                    return VenueReviewResponse.from(review, venueName, displayName(user.getId()));
                })
                .toList();
    }

    @Transactional
    public VenueReviewResponse submitReview(Long venueId, String email, VenueReviewRequest request) {
        User user = findUser(email);
        if (user.getRole() != sportevent083.DANTsportevent083.user.entity.UserRole.CUSTOMER) {
            throw new SecurityException("Chỉ khách hàng mới có thể đánh giá cơ sở sân.");
        }
        Booking booking = bookingRepository.findByIdAndUserIdAndVenueId(request.bookingId(), user.getId(), venueId)
                .orElseThrow(() -> new SecurityException("Lịch đặt không thuộc tài khoản của bạn hoặc không đúng sân."));
        if (booking.getStatus() != BookingStatus.COMPLETED || booking.getPaymentStatus() != PaymentStatus.SUCCESS) {
            throw new IllegalStateException("Bạn chỉ có thể đánh giá sau khi lịch đã hoàn tất và thanh toán được xác nhận.");
        }
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));

        VenueReview review = reviewRepository.findByBookingId(booking.getId()).orElseGet(VenueReview::new);
        if (review.getId() != null && !review.getUserId().equals(user.getId())) {
            throw new SecurityException("Bạn không có quyền cập nhật đánh giá này.");
        }
        review.setUserId(user.getId());
        review.setVenueId(venueId);
        review.setBookingId(booking.getId());
        review.setRating(request.rating());
        review.setComment(clean(request.comment()));
        VenueReview saved = reviewRepository.save(review);

        Double average = reviewRepository.averageRatingByVenueId(venueId);
        venue.setRating(average == null ? 0.0 : Math.round(average * 100.0) / 100.0);
        venue.setReviewCount(Math.toIntExact(reviewRepository.countByVenueId(venueId)));
        venueRepository.save(venue);
        return VenueReviewResponse.from(saved, venue.getName(), displayName(user.getId()));
    }

    private User findUser(String email) {
        return userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    private String displayName(Long userId) {
        return userRepository.findById(userId).map(user -> {
            String fullName = user.getFullName() == null ? "Khách SportEvent" : user.getFullName().trim();
            String[] parts = fullName.split("\\s+");
            if (parts.length < 2) return parts[0];
            return parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
        }).orElse("Khách SportEvent");
    }

    private String clean(String value) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        return trimmed.length() <= 1000 ? trimmed : trimmed.substring(0, 1000);
    }
}

