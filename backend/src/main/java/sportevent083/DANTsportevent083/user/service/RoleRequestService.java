package sportevent083.DANTsportevent083.user.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.user.dto.RoleRequestDtos;
import sportevent083.DANTsportevent083.user.entity.OwnerVerificationStatus;
import sportevent083.DANTsportevent083.user.entity.RoleRequest;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.RoleRequestRepository;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Customers ask to become OWNER/ORGANIZER; admins approve (role is granted) or reject (with a reason). */
@Service
public class RoleRequestService {

    private static final Map<UserRole, String> ROLE_NAMES = Map.of(
            UserRole.OWNER, "Chủ sân",
            UserRole.ORGANIZER, "Ban tổ chức");

    private final RoleRequestRepository requests;
    private final UserRepository users;
    private final NotificationService notifications;
    private final AdminLogRepository adminLogs;

    public RoleRequestService(RoleRequestRepository requests, UserRepository users,
                              NotificationService notifications, AdminLogRepository adminLogs) {
        this.requests = requests;
        this.users = users;
        this.notifications = notifications;
        this.adminLogs = adminLogs;
    }

    @Transactional
    public RoleRequestDtos.Response submit(String email, RoleRequestDtos.Create body) {
        User user = byEmail(email);
        if (!ROLE_NAMES.containsKey(body.requestedRole())) {
            throw new IllegalArgumentException("Chỉ có thể đăng ký vai trò Chủ sân hoặc Ban tổ chức.");
        }
        if (user.getRole() == body.requestedRole() || user.getRole() == UserRole.ADMIN) {
            throw new IllegalStateException("Tài khoản của bạn đã có quyền này.");
        }
        if (requests.existsByUserIdAndStatus(user.getId(), RoleRequest.Status.PENDING)) {
            throw new IllegalStateException("Bạn đang có một yêu cầu chờ duyệt. Vui lòng đợi quản trị viên phản hồi.");
        }

        RoleRequest request = new RoleRequest();
        request.setUserId(user.getId());
        request.setRequestedRole(body.requestedRole());
        request.setOrganizationName(body.organizationName().trim());
        request.setOrganizationAddress(trimOrNull(body.organizationAddress()));
        String contactPhone = sportevent083.DANTsportevent083.common.service.InputRules.phone(body.contactPhone(), "Số điện thoại liên hệ");
        request.setContactPhone(contactPhone != null ? contactPhone : user.getPhone());
        request.setReason(body.reason().trim());
        RoleRequest saved = requests.save(request);

        String roleName = ROLE_NAMES.get(body.requestedRole());
        users.findByRole(UserRole.ADMIN).forEach(admin -> notifications.notifyUser(admin.getId(),
                "Yêu cầu nâng cấp tài khoản mới",
                user.getFullName() + " muốn trở thành " + roleName + " (" + request.getOrganizationName() + ").",
                "ACCOUNT_REQUEST"));
        notifications.notifyUser(user.getId(), "Đã gửi yêu cầu " + roleName,
                "Quản trị viên sẽ xem xét hồ sơ và phản hồi sớm nhất.", "ACCOUNT_REQUEST");
        return RoleRequestDtos.Response.from(saved, user);
    }

    public List<RoleRequestDtos.Response> mine(String email) {
        User user = byEmail(email);
        return requests.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(r -> RoleRequestDtos.Response.from(r, user)).toList();
    }

    @Transactional
    public RoleRequestDtos.Response cancel(String email, Long id) {
        User user = byEmail(email);
        RoleRequest request = requests.findById(id)
                .filter(r -> r.getUserId().equals(user.getId()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu."));
        if (request.getStatus() != RoleRequest.Status.PENDING) {
            throw new IllegalStateException("Chỉ có thể hủy yêu cầu đang chờ duyệt.");
        }
        request.setStatus(RoleRequest.Status.CANCELLED);
        return RoleRequestDtos.Response.from(request, user);
    }

    public List<RoleRequestDtos.Response> listForAdmin(RoleRequest.Status status) {
        List<RoleRequest> list = status == null ? requests.findAllByOrderByCreatedAtDesc() : requests.findByStatusOrderByCreatedAtAsc(status);
        Map<Long, User> byId = users.findAllById(list.stream().map(RoleRequest::getUserId).distinct().toList())
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        return list.stream().map(r -> RoleRequestDtos.Response.from(r, byId.get(r.getUserId()))).toList();
    }

    public long countPending() {
        return requests.countByStatus(RoleRequest.Status.PENDING);
    }

    @Transactional
    public RoleRequestDtos.Response review(String adminEmail, Long id, RoleRequestDtos.Review body) {
        User admin = byEmail(adminEmail);
        RoleRequest request = requests.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu."));
        if (request.getStatus() != RoleRequest.Status.PENDING) {
            throw new IllegalStateException("Yêu cầu này đã được xử lý.");
        }
        if (body.status() != RoleRequest.Status.APPROVED && body.status() != RoleRequest.Status.REJECTED) {
            throw new IllegalArgumentException("Kết quả xét duyệt chỉ có thể là Duyệt hoặc Từ chối.");
        }
        if (body.status() == RoleRequest.Status.REJECTED && (body.note() == null || body.note().isBlank())) {
            throw new IllegalArgumentException("Vui lòng ghi lý do từ chối để người dùng biết cách bổ sung.");
        }
        User user = users.findById(request.getUserId()).orElseThrow(() -> new IllegalArgumentException("Tài khoản không còn tồn tại."));

        request.setStatus(body.status());
        request.setAdminNote(trimOrNull(body.note()));
        request.setReviewedBy(admin.getId());
        request.setReviewedAt(LocalDateTime.now());
        String roleName = ROLE_NAMES.get(request.getRequestedRole());

        if (body.status() == RoleRequest.Status.APPROVED) {
            user.setRole(request.getRequestedRole());
            if (request.getRequestedRole() == UserRole.OWNER) {
                user.setBusinessName(request.getOrganizationName());
                user.setBusinessAddress(request.getOrganizationAddress());
                // The admin has reviewed the business details while approving the request.
                user.setOwnerVerificationStatus(OwnerVerificationStatus.VERIFIED);
                user.setOwnerVerificationNote(null);
            }
            users.save(user);
            notifications.notifyUser(user.getId(), "Yêu cầu " + roleName + " đã được duyệt",
                    "Tài khoản của bạn đã được nâng cấp thành " + roleName + ". Hãy tải lại trang hoặc đăng nhập lại để dùng chức năng mới.",
                    "ACCOUNT_REQUEST");
        } else {
            notifications.notifyUser(user.getId(), "Yêu cầu " + roleName + " chưa được duyệt",
                    "Lý do: " + request.getAdminNote(), "ACCOUNT_REQUEST");
        }
        adminLogs.save(new AdminLog(admin.getId(), "ROLE_REQUEST_" + body.status().name(),
                "Xét duyệt yêu cầu " + roleName + " của " + user.getEmail() + " -> " + body.status()));
        return RoleRequestDtos.Response.from(request, user);
    }

    private User byEmail(String email) {
        return users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    private static String trimOrNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
