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

// CN: Nghiệp vụ đánh giá sân (chỉ khi lịch đã hoàn tất và thanh toán)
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
                .filter(review -> !Boolean.TRUE.equals(review.getHidden()))
                .map(review -> VenueReviewResponse.from(review, venue.getName(), displayName(review.getUserId())))
                .toList();
    }

    /** Admin moderation list: every review, newest first, hidden ones included. */
    public List<VenueReviewResponse> getAllForAdmin() {
        java.util.Map<Long, String> names = new java.util.HashMap<>();
        return reviewRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(review -> VenueReviewResponse.from(review,
                        names.computeIfAbsent(review.getVenueId(), id -> venueRepository.findById(id).map(Venue::getName).orElse("Sân đã lưu trữ")),
                        displayName(review.getUserId())))
                .toList();
    }

    /** Hide (with a reason sent to the reviewer) or restore a review, then refresh the venue's rating. */
    @Transactional
    public VenueReviewResponse setHidden(Long reviewId, boolean hidden, String reason) {
        VenueReview review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đánh giá."));
        String why = clean(reason);
        if (hidden && why == null) throw new IllegalArgumentException("Vui lòng ghi lý do ẩn đánh giá.");
        review.setHidden(hidden);
        review.setHiddenReason(hidden ? (why.length() > 255 ? why.substring(0, 255) : why) : null);
        VenueReview saved = reviewRepository.save(review);
        Venue venue = venueRepository.findById(review.getVenueId()).orElse(null);
        if (venue != null) refreshRating(venue);
        return VenueReviewResponse.from(saved, venue == null ? "Sân đã lưu trữ" : venue.getName(), displayName(review.getUserId()));
    }

    private void refreshRating(Venue venue) {
        Double average = reviewRepository.averageRatingByVenueId(venue.getId());
        venue.setRating(average == null ? 0.0 : Math.round(average * 100.0) / 100.0);
        venue.setReviewCount(Math.toIntExact(reviewRepository.countByVenueId(venue.getId())));
        venueRepository.save(venue);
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
        refreshRating(venue);
        return VenueReviewResponse.from(saved, venue.getName(), displayName(user.getId()));
    }

    /** Reviews on the signed-in owner's courts only, hidden ones included so the owner knows why. */
    public List<VenueReviewResponse> getOwnerReviews(String email) {
        User owner = findUser(email);
        java.util.Map<Long, String> mine = new java.util.HashMap<>();
        venueRepository.findByOwnerId(owner.getId()).forEach(v -> mine.put(v.getId(), v.getName()));
        return reviewRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> mine.containsKey(r.getVenueId()))
                .map(r -> VenueReviewResponse.from(r, mine.get(r.getVenueId()), displayName(r.getUserId())))
                .toList();
    }

    /** The owner answers a review on one of their own courts; the reviewer is notified. */
    @Transactional
    public VenueReviewResponse reply(Long reviewId, String email, String text) {
        User owner = findUser(email);
        VenueReview review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đánh giá."));
        Venue venue = venueRepository.findById(review.getVenueId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (!owner.getId().equals(venue.getOwnerId())) {
            throw new SecurityException("Bạn chỉ phản hồi được đánh giá trên sân của mình.");
        }
        String answer = clean(text);
        review.setOwnerReply(answer);
        review.setOwnerRepliedAt(answer == null ? null : java.time.LocalDateTime.now());
        VenueReview saved = reviewRepository.save(review);
        if (answer != null && notifications != null) {
            notifications.notifyUser(review.getUserId(), "Chủ sân đã phản hồi đánh giá",
                    venue.getName() + ": " + (answer.length() > 120 ? answer.substring(0, 120) + "…" : answer), "REVIEW");
        }
        return VenueReviewResponse.from(saved, venue.getName(), displayName(review.getUserId()));
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private sportevent083.DANTsportevent083.notification.service.NotificationService notifications;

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

