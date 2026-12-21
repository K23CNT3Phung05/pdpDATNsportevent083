package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

/**
 * What the admin oversees: every owner account, how many venues it runs, how they operate and what they earn,
 * plus the totals of the whole system. Revenue is counted the same way as on the owner's revenue page:
 * paid bookings by play date (court fee and items ordered with them) and paid counter/delivery orders by order date.
 */
@Service
public class AdminOwnerReportService {

    private final UserRepository users;
    private final VenueRepository venues;
    private final BookingRepository bookings;
    private final OrderRepository orders;

    public AdminOwnerReportService(UserRepository users, VenueRepository venues, BookingRepository bookings, OrderRepository orders) {
        this.users = users;
        this.venues = venues;
        this.bookings = bookings;
        this.orders = orders;
    }

    /** Figures of one venue, one owner or the whole system over the chosen period. */
    public static final class Figures {
        public int bookings, completed, cancelled, walkIns, shopOrders;
        public double court, shop, unpaid, voucher, hours;
        public double getTotal() { return court + shop; }
        public double getCancelRate() { return bookings == 0 ? 0 : Math.round(cancelled * 1000.0 / bookings) / 10.0; }
        void add(Figures o) {
            bookings += o.bookings; completed += o.completed; cancelled += o.cancelled; walkIns += o.walkIns; shopOrders += o.shopOrders;
            court += o.court; shop += o.shop; unpaid += o.unpaid; voucher += o.voucher; hours += o.hours;
        }
    }

    public record VenueRow(Long id, String name, String sportName, String provinceName, String status, boolean active,
                           int courts, double rating, int reviewCount, Figures figures) { }

    public record OwnerRow(Long id, String fullName, String email, String phone, String businessName, String status,
                           String verification, boolean bankAccount, LocalDateTime joinedAt, LocalDate lastPlayDate,
                           int venueCount, int approvedVenues, int pendingVenues, int hiddenVenues, int courts,
                           Figures figures, List<VenueRow> venues) { }

    public record MonthRow(String month, double court, double shop, int bookings) { }

    public record SportRow(String sportName, int venues, double court, double shop, int bookings) { }

    public record Report(LocalDate from, LocalDate to, int owners, int venues, int approvedVenues, int courts,
                         Figures totals, List<MonthRow> months, List<SportRow> sports, List<OwnerRow> ownerRows) { }

    // CN: Admin - bao cao tung chu san (so san, van hanh, doanh thu) va tong hop toan he thong
    public Report report(LocalDate from, LocalDate to) {
        LocalDate end = to == null ? YearMonth.now().atEndOfMonth() : to;
        LocalDate start = from == null ? end.withDayOfMonth(1) : from;
        if (start.isAfter(end)) throw new IllegalArgumentException("Ngày bắt đầu phải trước ngày kết thúc.");

        List<Venue> allVenues = venues.findAll();
        List<Booking> allBookings = bookings.findAll();
        List<Order> allOrders = orders.findAll();
        Map<Long, List<Booking>> bookingsByVenue = allBookings.stream().filter(b -> b.getVenueId() != null)
                .collect(Collectors.groupingBy(Booking::getVenueId));
        Map<Long, List<Order>> ordersByVenue = allOrders.stream().filter(o -> o.getVenueId() != null)
                .collect(Collectors.groupingBy(Order::getVenueId));

        Map<Long, Figures> venueFigures = new HashMap<>();
        for (Venue v : allVenues) {
            venueFigures.put(v.getId(), figures(bookingsByVenue.getOrDefault(v.getId(), List.of()),
                    ordersByVenue.getOrDefault(v.getId(), List.of()), start, end));
        }

        List<OwnerRow> ownerRows = new ArrayList<>();
        Figures totals = new Figures();
        Map<Long, List<Venue>> venuesByOwner = allVenues.stream().filter(v -> v.getOwnerId() != null)
                .collect(Collectors.groupingBy(Venue::getOwnerId));
        for (User owner : users.findByRole(UserRole.OWNER)) {
            List<Venue> own = venuesByOwner.getOrDefault(owner.getId(), List.of());
            Figures f = new Figures();
            List<VenueRow> rows = new ArrayList<>();
            int courts = 0;
            LocalDate lastPlay = null;
            for (Venue v : own) {
                Figures vf = venueFigures.get(v.getId());
                f.add(vf);
                int c = v.courtList().size();
                courts += c;
                rows.add(new VenueRow(v.getId(), v.getName(), v.getSportName(), v.getProvinceName(), String.valueOf(v.getStatus()),
                        v.isActive(), c, v.getReviewCount() != null && v.getReviewCount() > 0 && v.getRating() != null ? v.getRating() : 0,
                        v.getReviewCount() == null ? 0 : v.getReviewCount(), vf));
                for (Booking b : bookingsByVenue.getOrDefault(v.getId(), List.of())) {
                    if (b.getStatus() != BookingStatus.CANCELLED && b.getBookingDate() != null && !b.getBookingDate().isAfter(LocalDate.now())
                            && (lastPlay == null || b.getBookingDate().isAfter(lastPlay))) lastPlay = b.getBookingDate();
                }
            }
            rows.sort(Comparator.comparingDouble((VenueRow r) -> -r.figures().getTotal()));
            totals.add(f);
            ownerRows.add(new OwnerRow(owner.getId(), owner.getFullName(), owner.getEmail(), owner.getPhone(), owner.getBusinessName(),
                    String.valueOf(owner.getStatus()), String.valueOf(owner.getOwnerVerificationStatus()),
                    sportevent083.DANTsportevent083.payment.service.VietQr.hasBankAccount(owner), owner.getCreatedAt(), lastPlay,
                    own.size(), (int) own.stream().filter(v -> v.getStatus() == VenueStatus.APPROVED && v.isActive()).count(),
                    (int) own.stream().filter(v -> v.getStatus() == VenueStatus.PENDING).count(),
                    (int) own.stream().filter(v -> !v.isActive()).count(), courts, f, rows));
        }
        ownerRows.sort(Comparator.comparingDouble((OwnerRow r) -> -r.figures().getTotal()).thenComparing(OwnerRow::fullName,
                Comparator.nullsLast(Comparator.naturalOrder())));

        // Months of the year that ends at the chosen end date, for the trend chart.
        List<MonthRow> months = new ArrayList<>();
        YearMonth last = YearMonth.from(end);
        for (int i = 11; i >= 0; i--) {
            YearMonth ym = last.minusMonths(i);
            Figures m = figures(allBookings, allOrders, ym.atDay(1), ym.atEndOfMonth());
            months.add(new MonthRow(ym.toString(), m.court, m.shop, m.bookings - m.cancelled));
        }

        Map<String, SportRow> sports = new TreeMap<>();
        for (Venue v : allVenues) {
            Figures vf = venueFigures.get(v.getId());
            String key = v.getSportName() == null ? "Khác" : v.getSportName();
            SportRow old = sports.getOrDefault(key, new SportRow(key, 0, 0, 0, 0));
            sports.put(key, new SportRow(key, old.venues() + 1, old.court() + vf.court, old.shop() + vf.shop,
                    old.bookings() + vf.bookings - vf.cancelled));
        }
        List<SportRow> sportRows = sports.values().stream()
                .sorted(Comparator.comparingDouble((SportRow s) -> -(s.court() + s.shop()))).toList();

        int approved = (int) allVenues.stream().filter(v -> v.getStatus() == VenueStatus.APPROVED && v.isActive()).count();
        int allCourts = allVenues.stream().mapToInt(v -> v.courtList().size()).sum();
        return new Report(start, end, ownerRows.size(), allVenues.size(), approved, allCourts, totals, months, sportRows, ownerRows);
    }

    private static Figures figures(List<Booking> bs, List<Order> os, LocalDate from, LocalDate to) {
        Figures f = new Figures();
        Set<Long> inRangeBookingIds = new HashSet<>();
        for (Booking b : bs) {
            LocalDate d = b.getBookingDate();
            if (d == null || d.isBefore(from) || d.isAfter(to)) continue;
            inRangeBookingIds.add(b.getId());
            f.bookings++;
            if (b.getStatus() == BookingStatus.CANCELLED) { f.cancelled++; continue; }
            if (b.getStatus() == BookingStatus.COMPLETED) f.completed++;
            if (b.isWalkInBooking()) f.walkIns++;
            if (b.getStartTime() != null && b.getEndTime() != null) {
                f.hours += Math.max(0, java.time.Duration.between(b.getStartTime(), b.getEndTime()).toMinutes()) / 60.0;
            }
            f.voucher += b.getDiscountAmount() == null ? 0 : b.getDiscountAmount();
            double total = b.getTotalPrice() == null ? 0 : b.getTotalPrice();
            if (b.getPaymentStatus() == PaymentStatus.SUCCESS) {
                double attached = os.stream().filter(o -> b.getId().equals(o.getBookingId()) && o.getStatus() != OrderStatus.CANCELLED)
                        .mapToDouble(o -> o.getTotalAmount() == null ? 0 : o.getTotalAmount()).sum();
                f.court += total - attached;
                f.shop += attached;
            } else if (b.getStatus() != BookingStatus.PENDING) {
                f.unpaid += total;
            }
        }
        // Orders not bought with a booking: counter orders during play and home deliveries, by order date.
        for (Order o : os) {
            if (o.getBookingId() != null || o.getStatus() == OrderStatus.CANCELLED || o.getCreatedAt() == null) continue;
            LocalDate d = o.getCreatedAt().toLocalDate();
            if (d.isBefore(from) || d.isAfter(to)) continue;
            f.shopOrders++;
            double amount = o.getTotalAmount() == null ? 0 : o.getTotalAmount();
            if (o.getPaymentStatus() == PaymentStatus.SUCCESS) f.shop += amount; else f.unpaid += amount;
        }
        return f;
    }
}
