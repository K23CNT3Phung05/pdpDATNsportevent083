package sportevent083.DANTsportevent083.promotion.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.LoyaltySummary;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.PointHistory;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.Reward;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.Tier;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.VoucherResponse;
import sportevent083.DANTsportevent083.promotion.entity.PointTransaction;
import sportevent083.DANTsportevent083.promotion.entity.UserVoucher;
import sportevent083.DANTsportevent083.promotion.repository.PointTransactionRepository;
import sportevent083.DANTsportevent083.promotion.repository.UserVoucherRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Loyalty programme: customers earn 1 point per 10.000đ paid on completed bookings (times their tier
 * multiplier), get a bonus every 5 completed bookings, and exchange points for vouchers that discount
 * the court price of a later booking.
 */
@Service
public class LoyaltyService {

    public static final int POINT_UNIT = 10_000;
    public static final int MILESTONE_EVERY = 5;
    public static final int MILESTONE_BONUS = 100;
    public static final String SOURCE_WELCOME = "WELCOME";
    public static final String SOURCE_REDEEM = "REDEEM";

    public static final List<Tier> TIERS = List.of(
            new Tier("MEMBER", "Thành viên", 0, 1.0, List.of("Tích 1 điểm cho mỗi 10.000đ", "Voucher chào mừng 30.000đ")),
            new Tier("SILVER", "Bạc", 300, 1.2, List.of("Tích điểm x1.2", "Ưu tiên hỗ trợ khi đổi lịch")),
            new Tier("GOLD", "Vàng", 1000, 1.5, List.of("Tích điểm x1.5", "Quà sinh nhật từ đối tác")),
            new Tier("DIAMOND", "Kim cương", 3000, 2.0, List.of("Tích điểm x2", "Ưu đãi riêng cho hội viên"))
    );

    public static final List<Reward> REWARDS = List.of(
            new Reward("V20K", "Giảm 20.000đ", 150, "AMOUNT", 20_000, null, 100_000, 30, "Cho lịch đặt sân từ 100.000đ"),
            new Reward("V50K", "Giảm 50.000đ", 350, "AMOUNT", 50_000, null, 250_000, 30, "Cho lịch đặt sân từ 250.000đ"),
            new Reward("P10", "Giảm 10%", 400, "PERCENT", 10, 80_000.0, 0, 30, "Tối đa 80.000đ, áp dụng mọi lịch"),
            new Reward("V100K", "Giảm 100.000đ", 650, "AMOUNT", 100_000, null, 400_000, 45, "Cho lịch đặt sân từ 400.000đ"),
            new Reward("P20", "Giảm 20%", 900, "PERCENT", 20, 150_000.0, 200_000, 45, "Tối đa 150.000đ cho lịch từ 200.000đ")
    );

    /** Result of checking a voucher code against a booking amount. */
    public record VoucherCheck(UserVoucher voucher, double discount, String message, boolean ok) { }

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final PointTransactionRepository points;
    private final UserVoucherRepository vouchers;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final NotificationService notifications;

    public LoyaltyService(PointTransactionRepository points, UserVoucherRepository vouchers, UserRepository users,
                          BookingRepository bookings, NotificationService notifications) {
        this.points = points;
        this.vouchers = vouchers;
        this.users = users;
        this.bookings = bookings;
        this.notifications = notifications;
    }

    // CN: Tong hop diem, hang thanh vien, voucher cua khach
    public LoyaltySummary summary(String email) {
        User user = user(email);
        long balance = points.balanceOf(user.getId());
        long lifetime = points.lifetimeOf(user.getId());
        Tier tier = tierOf(lifetime);
        int idx = TIERS.indexOf(tier);
        Tier next = idx + 1 < TIERS.size() ? TIERS.get(idx + 1) : null;
        long toNext = next == null ? 0 : Math.max(0, next.minPoints() - lifetime);
        int progress = next == null ? 100
                : (int) Math.min(100, Math.round((lifetime - tier.minPoints()) * 100.0 / (next.minPoints() - tier.minPoints())));
        long completed = bookings.countByUserIdAndStatus(user.getId(), BookingStatus.COMPLETED);
        long toMilestone = MILESTONE_EVERY - (completed % MILESTONE_EVERY);
        List<VoucherResponse> mine = vouchers.findByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(VoucherResponse::from).toList();
        List<PointHistory> history = points.findTop50ByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(PointHistory::from).toList();
        return new LoyaltySummary(balance, lifetime, tier, next, toNext, progress, completed, MILESTONE_EVERY, MILESTONE_BONUS,
                toMilestone, POINT_UNIT, TIERS, REWARDS, mine, history);
    }

    public List<VoucherResponse> usableVouchers(String email) {
        return vouchers.findByUserIdOrderByCreatedAtDesc(user(email).getId()).stream()
                .filter(UserVoucher::isUsable).map(VoucherResponse::from).toList();
    }

    @Transactional
    // CN: Xu ly doi diem lay voucher
    public VoucherResponse redeem(String email, String rewardId) {
        User user = user(email);
        Reward reward = REWARDS.stream().filter(r -> r.id().equalsIgnoreCase(rewardId.trim())).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Phần quà không tồn tại."));
        long balance = points.balanceOf(user.getId());
        if (balance < reward.pointsCost()) {
            throw new IllegalStateException("Bạn cần thêm " + (reward.pointsCost() - balance) + " điểm để đổi phần quà này.");
        }
        UserVoucher v = new UserVoucher();
        v.setUserId(user.getId());
        v.setCode(newCode("SE"));
        v.setTitle(reward.title());
        v.setDiscountType(UserVoucher.Type.valueOf(reward.discountType()));
        v.setDiscountValue(reward.discountValue());
        v.setMaxDiscount(reward.maxDiscount());
        v.setMinSpend(reward.minSpend());
        v.setSource(SOURCE_REDEEM);
        v.setPointsSpent(reward.pointsCost());
        v.setExpiresAt(LocalDateTime.now().plusDays(reward.validDays()));
        v = vouchers.save(v);

        PointTransaction t = new PointTransaction();
        t.setUserId(user.getId());
        t.setPoints(-reward.pointsCost());
        t.setType(PointTransaction.Type.REDEEM);
        t.setVoucherId(v.getId());
        t.setDescription("Đổi voucher " + reward.title() + " (" + v.getCode() + ")");
        points.save(t);
        notifications.notifyUser(user.getId(), "Đổi điểm thành công",
                "Bạn đã đổi " + reward.pointsCost() + " điểm lấy voucher " + reward.title() + ". Mã: " + v.getCode() + ".", "PROMOTION");
        return VoucherResponse.from(v);
    }

    /**
     * Checks a code for this user, venue and amount without changing anything. Vouchers are funded by SportEvent, so they
     * only work at venues whose owner joined the programme; the welcome voucher is for the customer's first booking.
     */
    // CN: Kiem tra voucher hop le (han, san tham gia uu dai, lich dau tien)
    public VoucherCheck check(Long userId, String code, double amount, Venue venue) {
        if (code == null || code.isBlank()) return new VoucherCheck(null, 0, null, false);
        UserVoucher v = vouchers.findByCodeIgnoreCase(code.trim()).orElse(null);
        if (v == null || !v.getUserId().equals(userId)) return new VoucherCheck(null, 0, "Mã giảm giá không hợp lệ hoặc không thuộc tài khoản của bạn.", false);
        if (v.getStatus() == UserVoucher.Status.USED) return new VoucherCheck(v, 0, "Mã giảm giá này đã được sử dụng.", false);
        if (!v.isUsable()) return new VoucherCheck(v, 0, "Mã giảm giá đã hết hạn.", false);
        if (venue != null && !venue.takesPlatformVouchers())
            return new VoucherCheck(v, 0, "Sân này chưa tham gia chương trình ưu đãi SportEvent nên chưa áp dụng được voucher.", false);
        if (SOURCE_WELCOME.equals(v.getSource()) && bookings.countByUserIdAndStatusNot(userId, BookingStatus.CANCELLED) > 0)
            return new VoucherCheck(v, 0, "Voucher chào mừng chỉ áp dụng cho lịch đặt sân đầu tiên.", false);
        double min = v.getMinSpend() == null ? 0 : v.getMinSpend();
        if (amount < min) return new VoucherCheck(v, 0, "Đơn cần tối thiểu " + PromotionDtos.vnd(min) + " để dùng mã này.", false);
        double discount = v.discountFor(amount);
        return new VoucherCheck(v, discount, "Đã áp dụng: " + VoucherResponse.describe(v) + ".", discount > 0);
    }

    @Transactional
    public void markUsed(UserVoucher voucher, Long bookingId) {
        voucher.setStatus(UserVoucher.Status.USED);
        voucher.setUsedBookingId(bookingId);
        voucher.setUsedAt(LocalDateTime.now());
        vouchers.save(voucher);
    }

    /** A cancelled booking gives its voucher back while it is still valid. */
    @Transactional
    public void releaseForBooking(Long bookingId) {
        vouchers.findByUsedBookingId(bookingId).ifPresent(v -> {
            v.setStatus(UserVoucher.Status.AVAILABLE);
            v.setUsedBookingId(null);
            v.setUsedAt(null);
            vouchers.save(v);
            notifications.notifyUser(v.getUserId(), "Đã hoàn voucher", "Voucher " + v.getCode() + " đã được hoàn lại vào ví do lịch đặt bị hủy.", "PROMOTION");
        });
    }

    /** Called once when a booking becomes COMPLETED. Returns the points awarded. */
    @Transactional
    // CN: Cong diem khi lich hoan tat
    public int awardForBooking(Booking booking) {
        if (booking.isWalkInBooking()) return 0; // booked by the owner for a customer without an account
        if (points.existsByBookingIdAndType(booking.getId(), PointTransaction.Type.EARN)) return 0;
        Tier tier = tierOf(points.lifetimeOf(booking.getUserId()));
        int earned = (int) Math.floor(Math.floor(booking.getTotalPrice() / POINT_UNIT) * tier.multiplier());
        if (earned > 0) {
            PointTransaction t = new PointTransaction();
            t.setUserId(booking.getUserId());
            t.setPoints(earned);
            t.setType(PointTransaction.Type.EARN);
            t.setBookingId(booking.getId());
            t.setDescription("Hoàn thành lịch " + booking.getBookingCode() + (tier.multiplier() > 1 ? " (hạng " + tier.name() + " x" + tier.multiplier() + ")" : ""));
            points.save(t);
        }
        long completed = bookings.countByUserIdAndStatus(booking.getUserId(), BookingStatus.COMPLETED);
        int bonus = 0;
        if (completed > 0 && completed % MILESTONE_EVERY == 0) {
            bonus = MILESTONE_BONUS;
            PointTransaction b = new PointTransaction();
            b.setUserId(booking.getUserId());
            b.setPoints(bonus);
            b.setType(PointTransaction.Type.BONUS);
            b.setBookingId(booking.getId());
            b.setDescription("Thưởng mốc " + completed + " lịch hoàn thành");
            points.save(b);
        }
        if (earned + bonus > 0) {
            Tier after = tierOf(points.lifetimeOf(booking.getUserId()));
            String msg = "Bạn nhận " + earned + " điểm từ lịch " + booking.getBookingCode()
                    + (bonus > 0 ? " và " + bonus + " điểm thưởng mốc " + completed + " lịch" : "") + ".";
            if (!after.key().equals(tier.key())) msg += " Chúc mừng bạn lên hạng " + after.name() + "!";
            notifications.notifyUser(booking.getUserId(), "Cộng điểm thưởng", msg, "PROMOTION");
        }
        return earned + bonus;
    }

    /** Preview of the points a booking of this amount will earn. */
    public int previewPoints(Long userId, double amount) {
        Tier tier = userId == null ? TIERS.get(0) : tierOf(points.lifetimeOf(userId));
        return (int) Math.floor(Math.floor(amount / POINT_UNIT) * tier.multiplier());
    }

    @Transactional
    public void grantWelcome(Long userId) {
        if (vouchers.existsByUserIdAndSource(userId, SOURCE_WELCOME)) return;
        UserVoucher v = new UserVoucher();
        v.setUserId(userId);
        v.setCode(newCode("HELLO"));
        v.setTitle("Quà chào mừng thành viên mới");
        v.setDiscountType(UserVoucher.Type.AMOUNT);
        v.setDiscountValue(30_000.0);
        v.setMinSpend(150_000.0);
        v.setSource(SOURCE_WELCOME);
        v.setExpiresAt(LocalDateTime.now().plusDays(30));
        vouchers.save(v);
        notifications.notifyUser(userId, "Bạn có voucher chào mừng 🎁",
                "Giảm 30.000đ cho lịch đặt sân đầu tiên từ 150.000đ. Mã: " + v.getCode() + " (hạn 30 ngày).", "PROMOTION");
    }

    /** Demo data: some history so the loyalty screen is not empty. */
    @Transactional
    public void seedDemo(Long userId) {
        if (points.balanceOf(userId) != 0 || points.lifetimeOf(userId) != 0) return;
        grantWelcome(userId);
        String[][] rows = {{"180", "Hoàn thành lịch SE-DEMO01"}, {"120", "Hoàn thành lịch SE-DEMO02"}, {"100", "Thưởng mốc 5 lịch hoàn thành"}, {"60", "Hoàn thành lịch SE-DEMO03"}};
        for (String[] r : rows) {
            PointTransaction t = new PointTransaction();
            t.setUserId(userId);
            t.setPoints(Integer.parseInt(r[0]));
            t.setType(r[1].startsWith("Thưởng") ? PointTransaction.Type.BONUS : PointTransaction.Type.EARN);
            t.setDescription(r[1]);
            points.save(t);
        }
    }

    public static Tier tierOf(long lifetime) {
        Tier result = TIERS.get(0);
        for (Tier t : TIERS) if (lifetime >= t.minPoints()) result = t;
        return result;
    }

    public String newCode(String prefix) {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder(prefix).append('-');
            for (int i = 0; i < 6; i++) sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            String code = sb.toString();
            if (!vouchers.existsByCode(code)) return code;
        }
        throw new IllegalStateException("Không tạo được mã voucher, vui lòng thử lại.");
    }

    private User user(String email) {
        return users.findByEmailIgnoreCase(email.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }

    public Long userIdOrNull(String email) {
        if (email == null || email.isBlank() || "anonymousUser".equals(email)) return null;
        return users.findByEmailIgnoreCase(email.trim()).map(User::getId).orElse(null);
    }
}
