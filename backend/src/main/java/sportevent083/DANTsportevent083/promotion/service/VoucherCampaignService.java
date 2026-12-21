package sportevent083.DANTsportevent083.promotion.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos;
import sportevent083.DANTsportevent083.promotion.entity.UserVoucher;
import sportevent083.DANTsportevent083.promotion.entity.VoucherCampaign;
import sportevent083.DANTsportevent083.promotion.entity.VoucherCampaign.Audience;
import sportevent083.DANTsportevent083.promotion.repository.PointTransactionRepository;
import sportevent083.DANTsportevent083.promotion.repository.UserVoucherRepository;
import sportevent083.DANTsportevent083.promotion.repository.VoucherCampaignRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Admin promotions: send a voucher to all customers, to one membership tier, or to a list of e-mails.
 * The vouchers are funded by SportEvent like the loyalty ones, so they work only at venues in the programme
 * and the discount is paid back to the owner through the voucher settlement.
 */
// CN: Admin tung dot voucher khuyen mai cho khach (tat ca / theo hang / theo email), co the thu hoi
@Service
public class VoucherCampaignService {

    public static final String SOURCE_CAMPAIGN = "CAMPAIGN";
    private static final int MAX_RECIPIENTS = 5000;
    private static final int MAX_DAYS = 180;

    public record CampaignRequest(String title, UserVoucher.Type discountType, Double discountValue, Double maxDiscount,
                                  Double minSpend, LocalDate expiresOn, Audience audience, String tier, String emails) { }

    public record Preview(int count, List<String> unknownEmails) { }

    public record CampaignView(Long id, String title, String offer, UserVoucher.Type discountType, Double discountValue,
                               Double maxDiscount, Double minSpend, LocalDateTime expiresAt, Audience audience,
                               String audienceLabel, int issued, int used, double discountGiven, String status,
                               String createdBy, LocalDateTime createdAt, LocalDateTime revokedAt) { }

    private final VoucherCampaignRepository campaigns;
    private final UserVoucherRepository vouchers;
    private final UserRepository users;
    private final PointTransactionRepository points;
    private final BookingRepository bookings;
    private final LoyaltyService loyalty;
    private final NotificationService notifications;

    public VoucherCampaignService(VoucherCampaignRepository campaigns, UserVoucherRepository vouchers, UserRepository users,
                                  PointTransactionRepository points, BookingRepository bookings, LoyaltyService loyalty,
                                  NotificationService notifications) {
        this.campaigns = campaigns;
        this.vouchers = vouchers;
        this.users = users;
        this.points = points;
        this.bookings = bookings;
        this.loyalty = loyalty;
        this.notifications = notifications;
    }

    public List<CampaignView> list() {
        return campaigns.findAllByOrderByCreatedAtDesc().stream().map(this::view).toList();
    }

    public Preview preview(CampaignRequest r) {
        Targets t = targets(r);
        return new Preview(t.users.size(), t.unknown);
    }

    @Transactional
    public CampaignView create(String adminEmail, CampaignRequest r) {
        String title = r.title() == null ? "" : r.title().trim();
        if (title.length() < 3 || title.length() > 120) throw new IllegalArgumentException("Tên đợt khuyến mãi cần từ 3 đến 120 ký tự.");
        if (r.discountType() == null) throw new IllegalArgumentException("Chọn kiểu giảm giá.");
        double value = r.discountValue() == null ? 0 : r.discountValue();
        double min = r.minSpend() == null ? 0 : r.minSpend();
        Double max = null;
        if (min < 0 || min > 10_000_000) throw new IllegalArgumentException("Đơn tối thiểu từ 0 đến 10.000.000đ.");
        if (r.discountType() == UserVoucher.Type.AMOUNT) {
            if (value < 5_000 || value > 1_000_000) throw new IllegalArgumentException("Mức giảm từ 5.000đ đến 1.000.000đ.");
            if (min > 0 && value >= min) throw new IllegalArgumentException("Mức giảm phải nhỏ hơn đơn tối thiểu.");
        } else {
            if (value < 1 || value > 50) throw new IllegalArgumentException("Phần trăm giảm từ 1% đến 50%.");
            max = r.maxDiscount();
            if (max == null || max < 5_000 || max > 1_000_000) throw new IllegalArgumentException("Nhập mức giảm tối đa từ 5.000đ đến 1.000.000đ.");
        }
        LocalDate today = LocalDate.now();
        if (r.expiresOn() == null || !r.expiresOn().isAfter(today) || r.expiresOn().isAfter(today.plusDays(MAX_DAYS))) {
            throw new IllegalArgumentException("Hạn dùng từ ngày mai đến tối đa " + MAX_DAYS + " ngày.");
        }
        Targets t = targets(r);
        if (!t.unknown.isEmpty()) throw new IllegalArgumentException("Các email sau không phải tài khoản khách hàng đang hoạt động: " + String.join(", ", t.unknown));
        if (t.users.isEmpty()) throw new IllegalStateException("Không có khách hàng nào thuộc đối tượng đã chọn.");
        if (t.users.size() > MAX_RECIPIENTS) throw new IllegalStateException("Mỗi đợt gửi tối đa " + MAX_RECIPIENTS + " khách.");

        User admin = users.findByEmailIgnoreCase(adminEmail).orElse(null);
        VoucherCampaign c = new VoucherCampaign();
        c.setTitle(title);
        c.setDiscountType(r.discountType());
        c.setDiscountValue(value);
        c.setMaxDiscount(max);
        c.setMinSpend(min);
        c.setExpiresAt(r.expiresOn().atTime(23, 59, 59));
        c.setAudience(r.audience());
        c.setTier(r.audience() == Audience.TIER ? r.tier() : null);
        c.setIssuedCount(t.users.size());
        c.setCreatedBy(admin == null ? adminEmail : admin.getFullName());
        c = campaigns.save(c);

        String offer = offer(c);
        for (User u : t.users) {
            UserVoucher v = new UserVoucher();
            v.setUserId(u.getId());
            v.setCode(loyalty.newCode("KM"));
            v.setTitle(title);
            v.setDiscountType(c.getDiscountType());
            v.setDiscountValue(value);
            v.setMaxDiscount(max);
            v.setMinSpend(min);
            v.setSource(SOURCE_CAMPAIGN);
            v.setCampaignId(c.getId());
            v.setExpiresAt(c.getExpiresAt());
            vouchers.save(v);
            notifications.notifyUser(u.getId(), "Bạn nhận được voucher: " + title,
                    offer + ". Mã " + v.getCode() + ", dùng đến " + r.expiresOn().format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                            + ". Xem trong Ưu đãi & điểm thưởng.", "PROMOTION");
        }
        return view(c);
    }

    /** Stops a campaign: vouchers not used yet are withdrawn; the ones already used stay as they are. */
    @Transactional
    public CampaignView revoke(Long id) {
        VoucherCampaign c = campaigns.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đợt khuyến mãi."));
        if (c.getRevokedAt() != null) throw new IllegalStateException("Đợt này đã được thu hồi.");
        c.setRevokedAt(LocalDateTime.now());
        for (UserVoucher v : vouchers.findByCampaignId(id)) {
            if (v.getStatus() == UserVoucher.Status.AVAILABLE) {
                v.setStatus(UserVoucher.Status.EXPIRED);
                vouchers.save(v);
            }
        }
        return view(campaigns.save(c));
    }

    private record Targets(List<User> users, List<String> unknown) { }

    private Targets targets(CampaignRequest r) {
        if (r.audience() == null) throw new IllegalArgumentException("Chọn đối tượng nhận voucher.");
        List<User> customers = users.findByRole(UserRole.CUSTOMER).stream()
                .filter(u -> u.getStatus() == UserStatus.ACTIVE).toList();
        return switch (r.audience()) {
            case ALL -> new Targets(customers, List.of());
            case TIER -> {
                if (r.tier() == null || LoyaltyService.TIERS.stream().noneMatch(t -> t.key().equals(r.tier())))
                    throw new IllegalArgumentException("Chọn hạng thành viên.");
                yield new Targets(customers.stream()
                        .filter(u -> LoyaltyService.tierOf(points.lifetimeOf(u.getId())).key().equals(r.tier())).toList(), List.of());
            }
            case EMAILS -> {
                Set<String> wanted = new LinkedHashSet<>();
                for (String e : (r.emails() == null ? "" : r.emails()).split("[,;\\s]+")) if (!e.isBlank()) wanted.add(e.trim().toLowerCase());
                if (wanted.isEmpty()) throw new IllegalArgumentException("Nhập ít nhất một email khách hàng.");
                if (wanted.size() > 200) throw new IllegalArgumentException("Tối đa 200 email mỗi lần.");
                Map<String, User> byEmail = new HashMap<>();
                customers.forEach(u -> byEmail.put(u.getEmail().toLowerCase(), u));
                List<User> found = new ArrayList<>();
                List<String> unknown = new ArrayList<>();
                for (String e : wanted) { User u = byEmail.get(e); if (u != null) found.add(u); else unknown.add(e); }
                yield new Targets(found, unknown);
            }
        };
    }

    private CampaignView view(VoucherCampaign c) {
        List<UserVoucher> issued = vouchers.findByCampaignId(c.getId());
        List<Long> usedBookings = issued.stream().filter(v -> v.getStatus() == UserVoucher.Status.USED && v.getUsedBookingId() != null)
                .map(UserVoucher::getUsedBookingId).toList();
        double given = bookings.findAllById(usedBookings).stream()
                .mapToDouble(b -> b.getDiscountAmount() == null ? 0 : b.getDiscountAmount()).sum();
        String status = c.getRevokedAt() != null ? "REVOKED" : c.getExpiresAt().isBefore(LocalDateTime.now()) ? "EXPIRED" : "ACTIVE";
        String audience = switch (c.getAudience()) {
            case ALL -> "Tất cả khách hàng";
            case TIER -> "Hạng " + LoyaltyService.TIERS.stream().filter(t -> t.key().equals(c.getTier())).map(PromotionDtos.Tier::name).findFirst().orElse(c.getTier());
            case EMAILS -> "Khách chọn theo email";
        };
        return new CampaignView(c.getId(), c.getTitle(), offer(c), c.getDiscountType(), c.getDiscountValue(), c.getMaxDiscount(),
                c.getMinSpend(), c.getExpiresAt(), c.getAudience(), audience, issued.size(), usedBookings.size(), given, status,
                c.getCreatedBy(), c.getCreatedAt(), c.getRevokedAt());
    }

    private static String offer(VoucherCampaign c) {
        String main = c.getDiscountType() == UserVoucher.Type.PERCENT
                ? "Giảm " + Math.round(c.getDiscountValue()) + "% tối đa " + PromotionDtos.vnd(c.getMaxDiscount())
                : "Giảm " + PromotionDtos.vnd(c.getDiscountValue());
        double min = c.getMinSpend() == null ? 0 : c.getMinSpend();
        return main + (min > 0 ? " cho lịch từ " + PromotionDtos.vnd(min) : " cho mọi lịch đặt sân");
    }
}
