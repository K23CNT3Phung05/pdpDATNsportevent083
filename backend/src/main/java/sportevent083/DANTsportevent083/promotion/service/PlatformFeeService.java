package sportevent083.DANTsportevent083.promotion.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.payment.service.VietQr;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos;
import sportevent083.DANTsportevent083.promotion.entity.MonthlySettlement;
import sportevent083.DANTsportevent083.promotion.entity.PlatformSetting;
import sportevent083.DANTsportevent083.promotion.repository.MonthlySettlementRepository;
import sportevent083.DANTsportevent083.promotion.repository.PlatformSettingRepository;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * How SportEvent earns and balances its books with each owner, month by month:
 * <ul>
 *   <li>the owner owes a share of every court a customer booked in the app and played (walk-ins the owner types in are free),
 *       counted on the listed price because SportEvent pays the voucher part, and a share of every completed shop order;</li>
 *   <li>SportEvent owes the owner the voucher discounts of those bookings;</li>
 *   <li>the two are set off against each other: one transfer, in whichever direction the net goes.</li>
 * </ul>
 */
// CN: Hoa hong nen tang (% tien san dat qua app, % don hang) bu tru voi tien voucher, doi soat theo thang
@Service
public class PlatformFeeService {

    public record Fees(double bookingFeePercent, double shopFeePercent, String bankBin, String bankName, String bankAccountNo,
                       String bankAccountName, boolean hasBank) { }

    public record FeeRequest(Double bookingFeePercent, Double shopFeePercent, String bankBin, String bankAccountNo, String bankAccountName) { }

    /** One owner's month. direction: OWNER_PAYS, PLATFORM_PAYS or NONE. */
    public record OwnerMonth(Long ownerId, String ownerName, String ownerEmail, String month,
                             int bookingCount, double bookingBase, double bookingFeePercent, double bookingFee,
                             int orderCount, double shopBase, double shopFeePercent, double shopFee,
                             double voucherAmount, double net, String direction, String status, LocalDateTime settledAt,
                             double settledNet, String payToBank, String payToAccountNo, String payToAccountName,
                             String transferContent, String qrPayload) { }

    public record MonthSummary(String month, double bookingFee, double shopFee, double voucher, double profit,
                               double ownersOwe, double platformOwes, int open, List<OwnerMonth> owners, Fees fees) { }

    private final PlatformSettingRepository settings;
    private final MonthlySettlementRepository settlements;
    private final BookingRepository bookings;
    private final OrderRepository orders;
    private final VenueRepository venues;
    private final UserRepository users;
    private final NotificationService notifications;

    public PlatformFeeService(PlatformSettingRepository settings, MonthlySettlementRepository settlements, BookingRepository bookings,
                              OrderRepository orders, VenueRepository venues, UserRepository users, NotificationService notifications) {
        this.settings = settings;
        this.settlements = settlements;
        this.bookings = bookings;
        this.orders = orders;
        this.venues = venues;
        this.users = users;
        this.notifications = notifications;
    }

    // ---------- settings ----------

    public PlatformSetting setting() {
        return settings.findById(1L).orElseGet(PlatformSetting::new);
    }

    public Fees fees() {
        PlatformSetting s = setting();
        boolean bank = s.getBankBin() != null && VietQr.BANKS.containsKey(s.getBankBin()) && s.getBankAccountNo() != null && s.getBankAccountName() != null;
        return new Fees(s.getBookingFeePercent(), s.getShopFeePercent(), s.getBankBin(), bank ? VietQr.bankName(s.getBankBin()) : null,
                s.getBankAccountNo(), s.getBankAccountName(), bank);
    }

    @Transactional
    public Fees updateFees(FeeRequest r) {
        double b = r.bookingFeePercent() == null ? -1 : r.bookingFeePercent();
        double sh = r.shopFeePercent() == null ? -1 : r.shopFeePercent();
        if (b < 0 || b > 20) throw new IllegalArgumentException("Phí đặt sân từ 0% đến 20%.");
        if (sh < 0 || sh > 20) throw new IllegalArgumentException("Phí đơn hàng từ 0% đến 20%.");
        PlatformSetting s = setting();
        s.setBookingFeePercent(Math.round(b * 10) / 10.0);
        s.setShopFeePercent(Math.round(sh * 10) / 10.0);
        boolean anyBank = (r.bankBin() != null && !r.bankBin().isBlank()) || (r.bankAccountNo() != null && !r.bankAccountNo().isBlank());
        if (anyBank) {
            String[] acc = VietQr.cleanAccount(r.bankBin(), r.bankAccountNo(), r.bankAccountName());
            s.setBankBin(acc[0]);
            s.setBankAccountNo(acc[1]);
            s.setBankAccountName(acc[2]);
        }
        s.setUpdatedAt(LocalDateTime.now());
        settings.save(s);
        return fees();
    }

    // ---------- months ----------

    /** Fee owed on one completed booking made in the app: a share of its court price before the voucher. */
    public static double courtBase(Booking b, double attachedOrders) {
        double total = b.getTotalPrice() == null ? 0 : b.getTotalPrice();
        double discount = b.getDiscountAmount() == null ? 0 : b.getDiscountAmount();
        return Math.max(0, total - attachedOrders + discount);
    }

    public MonthSummary adminMonth(String month) {
        YearMonth ym = parseMonth(month);
        Map<Long, OwnerMonth> rows = compute(ym, null);
        List<OwnerMonth> list = new ArrayList<>(rows.values());
        list.sort(Comparator.comparing((OwnerMonth o) -> "OPEN".equals(o.status()) ? 0 : 1).thenComparing(o -> -Math.abs(o.net())));
        double bf = 0, sf = 0, v = 0, owe = 0, pays = 0;
        int open = 0;
        for (OwnerMonth o : list) {
            bf += o.bookingFee(); sf += o.shopFee(); v += o.voucherAmount();
            if ("OPEN".equals(o.status())) {
                open++;
                double rest = o.net() - o.settledNet();
                if (rest > 0) owe += rest; else pays -= rest;
            }
        }
        return new MonthSummary(ym.toString(), bf, sf, v, bf + sf - v, owe, pays, open, list, fees());
    }

    /** The owner's last twelve months that had any activity, newest first. */
    public List<OwnerMonth> ownerMonths(String ownerEmail) {
        User owner = users.findByEmailIgnoreCase(ownerEmail.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        List<OwnerMonth> out = new ArrayList<>();
        YearMonth now = YearMonth.now();
        for (int i = 0; i < 12; i++) {
            OwnerMonth m = compute(now.minusMonths(i), owner.getId()).get(owner.getId());
            if (m != null) out.add(m);
        }
        return out;
    }

    /** The admin closes an owner's month: the net was paid (by the owner or to the owner). */
    @Transactional
    public MonthSummary settle(String adminEmail, Long ownerId, String month) {
        YearMonth ym = parseMonth(month);
        if (!ym.isBefore(YearMonth.now()) && !ym.equals(YearMonth.now())) throw new IllegalArgumentException("Chưa tới tháng này.");
        OwnerMonth m = compute(ym, ownerId).get(ownerId);
        if (m == null) throw new IllegalStateException("Chủ sân này không có khoản nào trong tháng " + ym + ".");
        if (!"OPEN".equals(m.status())) throw new IllegalStateException("Tháng này đã đối soát xong.");
        User admin = users.findByEmailIgnoreCase(adminEmail).orElse(null);
        MonthlySettlement s = settlements.findByOwnerIdAndMonth(ownerId, ym.toString()).orElseGet(MonthlySettlement::new);
        s.setOwnerId(ownerId);
        s.setMonth(ym.toString());
        s.setBookingCount(m.bookingCount());
        s.setBookingBase(m.bookingBase());
        s.setBookingFeePercent(m.bookingFeePercent());
        s.setBookingFee(m.bookingFee());
        s.setShopBase(m.shopBase());
        s.setShopFeePercent(m.shopFeePercent());
        s.setShopFee(m.shopFee());
        s.setVoucherAmount(m.voucherAmount());
        s.setNetAmount(m.net());
        s.setSettledAt(LocalDateTime.now());
        s.setSettledBy(admin == null ? adminEmail : admin.getFullName());
        settlements.save(s);
        // The voucher part is paid with it: mark those bookings so the owner's voucher list reads "đã thanh toán".
        Set<Long> ownerVenues = venues.findByOwnerId(ownerId).stream().map(Venue::getId).collect(Collectors.toSet());
        LocalDateTime now = LocalDateTime.now();
        for (Booking b : bookings.findVoucherBookings(BookingStatus.COMPLETED, ym.atDay(1), ym.atEndOfMonth())) {
            if (ownerVenues.contains(b.getVenueId()) && b.getVoucherSettledAt() == null) { b.setVoucherSettledAt(now); bookings.save(b); }
        }
        double rest = m.net() - m.settledNet();
        String what = rest > 0 ? "SportEvent đã nhận " + PromotionDtos.vnd(rest) + " phí nền tảng"
                : rest < 0 ? "SportEvent đã chuyển cho bạn " + PromotionDtos.vnd(-rest) + " bù voucher"
                : "Phí nền tảng và tiền voucher đã bù trừ hết";
        notifications.notifyUser(ownerId, "Đã đối soát tháng " + ym.getMonthValue() + "/" + ym.getYear(),
                what + " (phí " + PromotionDtos.vnd(m.bookingFee() + m.shopFee()) + ", voucher " + PromotionDtos.vnd(m.voucherAmount()) + ").", "PAYMENT");
        return adminMonth(ym.toString());
    }

    // ---------- the figures ----------

    private Map<Long, OwnerMonth> compute(YearMonth ym, Long onlyOwner) {
        PlatformSetting fee = setting();
        Map<Long, Venue> venueById = venues.findAll().stream()
                .filter(v -> onlyOwner == null || onlyOwner.equals(v.getOwnerId()))
                .collect(Collectors.toMap(Venue::getId, Function.identity()));
        if (venueById.isEmpty()) return Map.of();
        List<Order> allOrders = orders.findAll().stream().filter(o -> o.getVenueId() != null && venueById.containsKey(o.getVenueId())).toList();
        Map<Long, Double> attached = new HashMap<>();
        for (Order o : allOrders) {
            if (o.getBookingId() != null && o.getStatus() != OrderStatus.CANCELLED)
                attached.merge(o.getBookingId(), o.getTotalAmount() == null ? 0 : o.getTotalAmount(), Double::sum);
        }
        Map<Long, double[]> acc = new LinkedHashMap<>(); // bookingCount, bookingBase, orderCount, shopBase, voucher
        for (Booking b : bookings.findByVenueIdInOrderByCreatedAtDesc(new ArrayList<>(venueById.keySet()))) {
            if (b.getStatus() != BookingStatus.COMPLETED || b.getBookingDate() == null || !YearMonth.from(b.getBookingDate()).equals(ym)) continue;
            Long owner = venueById.get(b.getVenueId()).getOwnerId();
            double[] a = acc.computeIfAbsent(owner, k -> new double[5]);
            double items = attached.getOrDefault(b.getId(), 0.0);
            a[4] += b.getDiscountAmount() == null ? 0 : b.getDiscountAmount();
            if (b.isWalkInBooking()) continue; // the owner brought this customer: no fee
            a[0]++;
            a[1] += courtBase(b, items);
            if (items > 0) { a[2]++; a[3] += items; }
        }
        for (Order o : allOrders) {
            if (o.getBookingId() != null || o.getStatus() != OrderStatus.COMPLETED || o.getCreatedAt() == null
                    || !YearMonth.from(o.getCreatedAt()).equals(ym)) continue;
            double[] a = acc.computeIfAbsent(venueById.get(o.getVenueId()).getOwnerId(), k -> new double[5]);
            a[2]++;
            a[3] += (o.getTotalAmount() == null ? 0 : o.getTotalAmount()) - (o.getShippingFee() == null ? 0 : o.getShippingFee()); // shipping goes to the carrier, not a sale
        }
        Map<Long, MonthlySettlement> closed = settlements.findByMonth(ym.toString()).stream()
                .collect(Collectors.toMap(MonthlySettlement::getOwnerId, Function.identity()));
        Map<Long, User> owners = users.findAllById(acc.keySet()).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Fees platform = fees();
        Map<Long, OwnerMonth> out = new LinkedHashMap<>();
        for (Map.Entry<Long, double[]> e : acc.entrySet()) {
            double[] a = e.getValue();
            MonthlySettlement s = closed.get(e.getKey());
            // A closed month keeps the rates of that day; later bookings in it (rare) are billed at the current rate.
            double br = s != null && s.getBookingFeePercent() != null ? s.getBookingFeePercent() : fee.getBookingFeePercent();
            double sr = s != null && s.getShopFeePercent() != null ? s.getShopFeePercent() : fee.getShopFeePercent();
            double bookingFee = Math.round(a[1] * br / 100.0);
            double shopFee = Math.round(a[3] * sr / 100.0);
            double net = bookingFee + shopFee - a[4];
            double settledNet = s == null ? 0 : s.getNetAmount();
            String status = s != null && Math.abs(net - settledNet) < 1 ? "SETTLED" : "OPEN";
            double rest = net - settledNet;
            String direction = Math.abs(rest) < 1 ? "NONE" : rest > 0 ? "OWNER_PAYS" : "PLATFORM_PAYS";
            User o = owners.get(e.getKey());
            String content = "SE083 PHI " + ym.toString().replace("-", "") + " CS" + e.getKey();
            String bank = null, no = null, name = null, qr = null;
            if ("OWNER_PAYS".equals(direction) && platform.hasBank()) {
                bank = platform.bankName(); no = platform.bankAccountNo(); name = platform.bankAccountName();
                qr = VietQr.payload(platform.bankBin(), no, Math.round(rest), content);
            } else if ("PLATFORM_PAYS".equals(direction) && VietQr.hasBankAccount(o)) {
                bank = VietQr.bankName(o.getBankBin()); no = o.getBankAccountNo(); name = o.getBankAccountName();
                qr = VietQr.payload(o.getBankBin(), no, Math.round(-rest), content);
            }
            out.put(e.getKey(), new OwnerMonth(e.getKey(), o == null ? "—" : o.getFullName(), o == null ? null : o.getEmail(), ym.toString(),
                    (int) a[0], a[1], br, bookingFee, (int) a[2], a[3], sr, shopFee, a[4], net, direction, status,
                    s == null ? null : s.getSettledAt(), settledNet, bank, no, name, content, qr));
        }
        return out;
    }

    private static YearMonth parseMonth(String month) {
        if (month == null || month.isBlank()) return YearMonth.now();
        try {
            return YearMonth.parse(month.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Tháng không hợp lệ, dùng dạng yyyy-MM.");
        }
    }
}
