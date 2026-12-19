package sportevent083.DANTsportevent083.promotion.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;
import sportevent083.DANTsportevent083.payment.service.VietQr;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Vouchers are issued and funded by SportEvent. The customer pays the venue the discounted price, so every month the
 * platform pays each venue owner back the voucher discounts of the bookings completed at their venues.
 */
@Service
public class VoucherSettlementService {

    /** One owner's voucher discounts in one month, as the admin sees it. */
    public record OwnerRow(Long ownerId, String ownerName, String ownerEmail, String bankName, String accountNo, String accountName,
                           int bookingCount, double amount, double settledAmount, double dueAmount, LocalDateTime settledAt,
                           String transferContent, String qrPayload, List<Line> lines) { }

    /** One booking inside a settlement. */
    public record Line(Long bookingId, String bookingCode, String venueName, LocalDate bookingDate, String voucherCode,
                       double discount, LocalDateTime settledAt) { }

    /** One month of the owner's own view. */
    public record OwnerMonth(String month, int bookingCount, double amount, double settledAmount, double dueAmount,
                             LocalDateTime settledAt, List<Line> lines) { }

    public record AdminSummary(String month, double amount, double settledAmount, double dueAmount, List<OwnerRow> owners) { }

    private final BookingRepository bookings;
    private final VenueRepository venues;
    private final UserRepository users;
    private final NotificationService notifications;

    public VoucherSettlementService(BookingRepository bookings, VenueRepository venues, UserRepository users,
                                    NotificationService notifications) {
        this.bookings = bookings;
        this.venues = venues;
        this.users = users;
        this.notifications = notifications;
    }

    public AdminSummary adminSummary(String month) {
        YearMonth ym = parseMonth(month);
        List<Booking> list = bookings.findVoucherBookings(BookingStatus.COMPLETED, ym.atDay(1), ym.atEndOfMonth());
        Map<Long, Venue> venueById = venuesOf(list);
        Map<Long, List<Booking>> byOwner = new LinkedHashMap<>();
        for (Booking b : list) {
            Venue v = venueById.get(b.getVenueId());
            if (v != null) byOwner.computeIfAbsent(v.getOwnerId(), k -> new ArrayList<>()).add(b);
        }
        Map<Long, User> owners = users.findAllById(byOwner.keySet()).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        List<OwnerRow> rows = new ArrayList<>();
        for (Map.Entry<Long, List<Booking>> e : byOwner.entrySet()) {
            User o = owners.get(e.getKey());
            List<Line> lines = e.getValue().stream().map(b -> line(b, venueById)).toList();
            double amount = sum(lines, false), settled = sum(lines, true), due = amount - settled;
            String content = "SE083 VOUCHER " + ym;
            boolean bank = o != null && VietQr.hasBankAccount(o);
            rows.add(new OwnerRow(e.getKey(), o == null ? "—" : o.getFullName(), o == null ? null : o.getEmail(),
                    bank ? VietQr.bankName(o.getBankBin()) : null, bank ? o.getBankAccountNo() : null, bank ? o.getBankAccountName() : null,
                    lines.size(), amount, settled, due, lastSettled(lines), content,
                    bank && due > 0 ? VietQr.payload(o.getBankBin(), o.getBankAccountNo(), Math.round(due), content) : null, lines));
        }
        rows.sort((a, b) -> Double.compare(b.dueAmount(), a.dueAmount()));
        double amount = rows.stream().mapToDouble(OwnerRow::amount).sum();
        double settled = rows.stream().mapToDouble(OwnerRow::settledAmount).sum();
        return new AdminSummary(ym.toString(), amount, settled, amount - settled, rows);
    }

    /** The admin has transferred the owner's voucher money for the month: mark those bookings settled. */
    @Transactional
    public AdminSummary settle(Long ownerId, String month) {
        YearMonth ym = parseMonth(month);
        List<Booking> list = bookings.findVoucherBookings(BookingStatus.COMPLETED, ym.atDay(1), ym.atEndOfMonth());
        Map<Long, Venue> venueById = venuesOf(list);
        LocalDateTime now = LocalDateTime.now();
        double paid = 0;
        int count = 0;
        for (Booking b : list) {
            Venue v = venueById.get(b.getVenueId());
            if (v == null || !v.getOwnerId().equals(ownerId) || b.getVoucherSettledAt() != null) continue;
            b.setVoucherSettledAt(now);
            bookings.save(b);
            paid += b.getDiscountAmount();
            count++;
        }
        if (count == 0) throw new IllegalStateException("Chủ sân này không còn khoản voucher nào cần thanh toán trong tháng " + ym + ".");
        notifications.notifyUser(ownerId, "SportEvent đã thanh toán tiền voucher",
                "SportEvent đã chuyển " + PromotionDtos.vnd(paid) + " bù voucher của " + count + " lịch đặt tháng "
                        + ym.getMonthValue() + "/" + ym.getYear() + ".", "PROMOTION");
        return adminSummary(month);
    }

    /** The owner's months, newest first: how much SportEvent owes and has paid back. */
    public List<OwnerMonth> ownerView(String ownerEmail) {
        User owner = users.findByEmailIgnoreCase(ownerEmail.trim()).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        List<Venue> mine = venues.findByOwnerId(owner.getId());
        if (mine.isEmpty()) return List.of();
        Map<Long, Venue> venueById = mine.stream().collect(Collectors.toMap(Venue::getId, Function.identity()));
        Map<String, List<Line>> byMonth = new LinkedHashMap<>();
        for (Booking b : bookings.findVoucherBookingsAtVenues(BookingStatus.COMPLETED, venueById.keySet())) {
            byMonth.computeIfAbsent(YearMonth.from(b.getBookingDate()).toString(), k -> new ArrayList<>()).add(line(b, venueById));
        }
        return byMonth.entrySet().stream().map(e -> {
            double amount = sum(e.getValue(), false), settled = sum(e.getValue(), true);
            return new OwnerMonth(e.getKey(), e.getValue().size(), amount, settled, amount - settled, lastSettled(e.getValue()), e.getValue());
        }).toList();
    }

    private Map<Long, Venue> venuesOf(List<Booking> list) {
        return venues.findAllById(list.stream().map(Booking::getVenueId).distinct().toList()).stream()
                .collect(Collectors.toMap(Venue::getId, Function.identity()));
    }

    private static Line line(Booking b, Map<Long, Venue> venueById) {
        Venue v = venueById.get(b.getVenueId());
        return new Line(b.getId(), b.getBookingCode(), v == null ? null : v.getName(), b.getBookingDate(), b.getVoucherCode(),
                b.getDiscountAmount() == null ? 0 : b.getDiscountAmount(), b.getVoucherSettledAt());
    }

    private static double sum(List<Line> lines, boolean settledOnly) {
        return lines.stream().filter(l -> !settledOnly || l.settledAt() != null).mapToDouble(Line::discount).sum();
    }

    private static LocalDateTime lastSettled(List<Line> lines) {
        return lines.stream().map(Line::settledAt).filter(java.util.Objects::nonNull).max(LocalDateTime::compareTo).orElse(null);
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
