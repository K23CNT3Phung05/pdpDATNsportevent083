package sportevent083.DANTsportevent083.admin.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

// CN: Nghiệp vụ admin duyệt và tạm ẩn sân
@Service
public class AdminVenueService {

    private final VenueRepository venueRepository;
    private final UserRepository userRepository;
    private final AdminLogRepository adminLogRepository;
    private final NotificationService notificationService;

    public AdminVenueService(
            VenueRepository venueRepository,
            UserRepository userRepository,
            AdminLogRepository adminLogRepository,
            NotificationService notificationService) {
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.adminLogRepository = adminLogRepository;
        this.notificationService = notificationService;
    }

    public List<VenueResponse> getAllVenues() {
        return mapWithOwners(venueRepository.findAll());
    }

    @Transactional
    public VenueResponse updateVenueStatus(Long venueId, String status, String reason) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));

        VenueStatus targetStatus;
        try {
            targetStatus = VenueStatus.valueOf(status.trim().toUpperCase());
        } catch (Exception e) {
            throw new IllegalArgumentException("Trạng thái sân không hợp lệ: " + status);
        }
        if (venue.getStatus() == VenueStatus.APPROVED && targetStatus != VenueStatus.APPROVED) {
            throw new IllegalStateException("Sân đã được duyệt; hãy dùng thao tác tạm ẩn hoặc xử lý riêng để không ảnh hưởng lịch đã đặt.");
        }
        if (targetStatus != VenueStatus.APPROVED && targetStatus != VenueStatus.REJECTED && targetStatus != VenueStatus.PENDING) {
            throw new IllegalArgumentException("Chỉ có thể duyệt, từ chối hoặc đưa hồ sơ sân về chờ duyệt.");
        }

        if (targetStatus == VenueStatus.REJECTED && (reason == null || reason.isBlank())) {
            throw new IllegalArgumentException("Vui lòng cung cấp lý do khi từ chối cơ sở sân.");
        }

        if (targetStatus == VenueStatus.APPROVED) {
            if (venue.getPricePerHour() == null || venue.getPricePerHour() <= 0) {
                throw new IllegalStateException("Chưa thể duyệt: cần xác nhận giá thuê lớn hơn 0.");
            }
            if (venue.getSlots() == null || venue.getSlots().isBlank()) {
                throw new IllegalStateException("Chưa thể duyệt: cần cập nhật giờ hoạt động và khung giờ nhận đặt.");
            }
            if (!isCoordinateValid(venue.getLatitude(), -90, 90)
                    || !isCoordinateValid(venue.getLongitude(), -180, 180)) {
                throw new IllegalStateException("Chưa thể duyệt: cần nhập tọa độ GPS hợp lệ để khách tìm đường và xem khoảng cách.");
            }
        }

        venue.setStatus(targetStatus);
        venue.setRejectionReason(targetStatus == VenueStatus.REJECTED ? reason.trim() : null);

        Venue saved = venueRepository.save(venue);
        notificationService.notifyUser(venue.getOwnerId(), "Cập nhật hồ sơ sân", targetStatus == VenueStatus.APPROVED ? "Sân " + venue.getName() + " đã được duyệt và mở đặt lịch." : targetStatus == VenueStatus.REJECTED ? "Hồ sơ sân " + venue.getName() + " cần chỉnh sửa: " + reason.trim() : "Hồ sơ sân " + venue.getName() + " đang chờ admin kiểm tra.", "VENUE");

        adminLogRepository.save(new AdminLog(
                0L,
                "VENUE_" + targetStatus.name(),
                "Cập nhật sân '" + venue.getName() + "' (ID " + venueId + ") -> " + targetStatus
                        + (reason != null && !reason.isBlank() ? " | Lý do: " + reason.trim() : "")
        ));

        return VenueResponse.from(saved);
    }

    /**
     * Take an approved venue off the public listing for breaking the rules. Bookings already made are kept;
     * the owner fixes the listing and resubmits it for review.
     */
    @Transactional
    public VenueResponse hideVenue(Long venueId, String reason) {
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở sân với ID: " + venueId));
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Vui lòng ghi lý do tạm ẩn sân.");
        }
        if (venue.getStatus() != VenueStatus.APPROVED) {
            throw new IllegalStateException("Chỉ tạm ẩn được sân đang hiển thị công khai.");
        }
        String why = reason.trim().length() > 200 ? reason.trim().substring(0, 200) : reason.trim();
        venue.setStatus(VenueStatus.REJECTED);
        venue.setRejectionReason("Tạm ẩn do vi phạm: " + why);
        Venue saved = venueRepository.save(venue);
        notificationService.notifyUser(venue.getOwnerId(), "Sân bị tạm ẩn",
                "Sân " + venue.getName() + " tạm ẩn khỏi trang đặt sân: " + why
                        + ". Các lịch đã đặt vẫn giữ nguyên; hãy chỉnh sửa và gửi lại để được duyệt.", "VENUE");
        adminLogRepository.save(new AdminLog(0L, "VENUE_HIDDEN",
                "Tạm ẩn sân '" + venue.getName() + "' (ID " + venueId + ") | Lý do: " + why));
        return VenueResponse.from(saved);
    }

    private List<VenueResponse> mapWithOwners(List<Venue> venues) {
        Map<Long, String> owners = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));
        return venues.stream()
                .map(v -> VenueResponse.from(v, owners.get(v.getOwnerId())))
                .toList();
    }

    private boolean isCoordinateValid(Double value, double min, double max) {
        return value != null && Double.isFinite(value) && value >= min && value <= max;
    }
}
