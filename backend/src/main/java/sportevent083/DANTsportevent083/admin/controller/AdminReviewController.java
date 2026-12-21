package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.venue.dto.VenueReviewResponse;
import sportevent083.DANTsportevent083.venue.entity.VenueReview;
import sportevent083.DANTsportevent083.venue.repository.VenueReviewRepository;
import sportevent083.DANTsportevent083.venue.service.VenueReviewService;

import java.util.List;
import java.util.Map;

/** Admin moderation of venue reviews: hide content that breaks the rules (with a reason) or restore it. */
@RestController
@RequestMapping("/api/admin/reviews")
public class AdminReviewController {

    private final VenueReviewService reviewService;
    private final VenueReviewRepository reviewRepository;
    private final NotificationService notificationService;
    private final AdminLogRepository adminLogRepository;

    public AdminReviewController(VenueReviewService reviewService, VenueReviewRepository reviewRepository,
                                 NotificationService notificationService, AdminLogRepository adminLogRepository) {
        this.reviewService = reviewService;
        this.reviewRepository = reviewRepository;
        this.notificationService = notificationService;
        this.adminLogRepository = adminLogRepository;
    }

    // CN: Admin - danh sach danh gia de kiem duyet
    @GetMapping
    public ResponseEntity<List<VenueReviewResponse>> list() {
        return ResponseEntity.ok(reviewService.getAllForAdmin());
    }

    /** Body: {"hidden": true, "reason": "Ngôn từ xúc phạm"} or {"hidden": false}. */
    // CN: Admin - an/hien danh gia vi pham
    @PutMapping("/{id}/visibility")
    public ResponseEntity<VenueReviewResponse> setVisibility(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        boolean hidden = Boolean.TRUE.equals(body.get("hidden")) || "true".equals(String.valueOf(body.get("hidden")));
        String reason = body.get("reason") == null ? null : String.valueOf(body.get("reason"));
        VenueReviewResponse result = reviewService.setHidden(id, hidden, reason);

        Long reviewerId = reviewRepository.findById(id).map(VenueReview::getUserId).orElse(null);
        if (reviewerId != null) {
            notificationService.notifyUser(reviewerId,
                    hidden ? "Đánh giá của bạn đã bị ẩn" : "Đánh giá của bạn đã hiển thị lại",
                    hidden ? "Đánh giá về " + result.venueName() + " vi phạm quy định nội dung: " + result.hiddenReason()
                            : "Đánh giá về " + result.venueName() + " đã được hiển thị trở lại.",
                    "REVIEW");
        }
        adminLogRepository.save(new AdminLog(0L, hidden ? "REVIEW_HIDDEN" : "REVIEW_RESTORED",
                (hidden ? "Ẩn" : "Hiện lại") + " đánh giá #" + id + " của sân '" + result.venueName() + "'"
                        + (hidden ? " — lý do: " + result.hiddenReason() : "")));
        return ResponseEntity.ok(result);
    }
}
