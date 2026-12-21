package sportevent083.DANTsportevent083.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.payment.entity.Payment;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.payment.repository.PaymentRepository;
import sportevent083.DANTsportevent083.promotion.service.PricingService;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;

/**
 * Sample play history for the owner accounts other than the main demo owner, so the admin's
 * "Chủ sân & doanh thu" report compares several real-looking accounts. It only adds bookings (and their
 * payments), once per owner: skipped when the first sample code of that owner exists. Nothing existing is changed.
 */
@Component
@Order(100)
@ConditionalOnProperty(name = "app.demo.owner-history", havingValue = "true", matchIfMissing = true)
public class OwnerHistorySeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(OwnerHistorySeeder.class);
    private final UserRepository users;
    private final VenueRepository venues;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final PricingService pricing;

    public OwnerHistorySeeder(UserRepository users, VenueRepository venues, BookingRepository bookings,
                              PaymentRepository payments, PricingService pricing) {
        this.users = users;
        this.venues = venues;
        this.bookings = bookings;
        this.payments = payments;
        this.pricing = pricing;
    }

    @Override
    public void run(String... args) {
        try {
            List<User> players = new ArrayList<>();
            for (String email : List.of("customer@sportevent.vn", "lan.player@sportevent.vn", "tuan.player@sportevent.vn", "quang.player@sportevent.vn")) {
                users.findByEmailIgnoreCase(email).ifPresent(players::add);
            }
            if (players.isEmpty()) return;
            int added = seed("owner2@sportevent.vn", "SE-N", 1.0, players) + seed("doitac@sportevent.vn", "SE-P", 0.6, players);
            if (added > 0) log.info("Đã thêm {} lịch đặt mẫu cho các chủ sân khác.", added);
        } catch (RuntimeException e) {
            log.warn("Không thêm được lịch mẫu cho chủ sân: {}", e.getMessage());
        }
    }

    private int seed(String ownerEmail, String prefix, double volume, List<User> players) {
        User owner = users.findByEmailIgnoreCase(ownerEmail).orElse(null);
        if (owner == null || bookings.findByBookingCodeIgnoreCase(prefix + "0001").isPresent()) return 0;
        List<Venue> own = venues.findByOwnerId(owner.getId()).stream()
                .filter(Venue::isActive)
                .filter(v -> v.getStatus() == VenueStatus.APPROVED)
                .filter(v -> v.getPricePerHour() != null && v.getPricePerHour() > 0)
                .filter(v -> v.getSlots() != null && v.getSlots().split(",").length >= 4)
                .limit(4)
                .toList();
        if (own.isEmpty()) return 0;
        Random rnd = new Random(prefix.hashCode());
        Set<String> used = new HashSet<>();
        int[] n = {1};
        LocalDate today = LocalDate.now();
        LocalDate thisMonth = today.withDayOfMonth(1);
        // Eleven past months of finished, paid games, growing slowly.
        for (int back = 11; back >= 1; back--) {
            LocalDate month = thisMonth.minusMonths(back);
            int games = (int) Math.round((2 + (11 - back) * 0.6 + rnd.nextInt(3)) * volume);
            for (int g = 0; g < games; g++) {
                Venue v = own.get(rnd.nextInt(own.size()));
                save(v, month.plusDays(rnd.nextInt(month.lengthOfMonth())), rnd.nextInt(slots(v).length),
                        BookingStatus.COMPLETED, true, null, players.get(rnd.nextInt(players.size())), prefix, n, used);
            }
        }
        // This month: games played and paid, games booked but not paid yet, one cancellation.
        int played = Math.max(2, (int) Math.round(6 * volume));
        for (int g = 0; g < played && today.getDayOfMonth() > 1; g++) {
            Venue v = own.get(g % own.size());
            save(v, thisMonth.plusDays(rnd.nextInt(today.getDayOfMonth() - 1)), rnd.nextInt(slots(v).length),
                    BookingStatus.COMPLETED, true, null, players.get(rnd.nextInt(players.size())), prefix, n, used);
        }
        for (int g = 0; g < Math.max(1, (int) Math.round(3 * volume)); g++) {
            Venue v = own.get(g % own.size());
            save(v, today.plusDays(1 + g), rnd.nextInt(slots(v).length), BookingStatus.CONFIRMED, false,
                    g == 0 ? "Đặt cho nhóm bạn, thanh toán tại sân" : null, players.get(rnd.nextInt(players.size())), prefix, n, used);
        }
        save(own.get(0), today.plusDays(2), 0, BookingStatus.CANCELLED, false, "Khách hủy: Không đủ người",
                players.get(rnd.nextInt(players.size())), prefix, n, used);
        return n[0] - 1;
    }

    private static String[] slots(Venue v) {
        return v.getSlots().split(",");
    }

    /** Saves one game unless that court already has a booking in the slot. */
    private void save(Venue v, LocalDate date, int slotIndex, BookingStatus status, boolean paid, String note,
                      User who, String prefix, int[] n, Set<String> used) {
        String slot = slots(v)[slotIndex].trim();
        if (!used.add(v.getId() + "|" + date + "|" + slot)) return;
        boolean busy = bookings.findByVenueIdAndBookingDateAndStatusNot(v.getId(), date, BookingStatus.CANCELLED).stream()
                .anyMatch(b -> slot.equals(b.getTimeSlot()));
        if (busy) return;
        String[] parts = slot.split("-");
        LocalTime start = LocalTime.parse(parts[0].trim());
        LocalTime end = LocalTime.parse(parts[1].trim());
        var q = pricing.quote(v, date, start, end);
        double court = Math.max(0, q.courtPrice());
        String code = String.format("%s%04d", prefix, n[0]++);

        Booking b = new Booking();
        b.setBookingCode(code);
        b.setUserId(who.getId());
        b.setVenueId(v.getId());
        b.setBookingDate(date);
        b.setStartTime(start);
        b.setEndTime(end);
        b.setTimeSlot(slot);
        b.setCustomerName(who.getFullName());
        b.setCustomerPhone(who.getPhone());
        b.setCustomerEmail(who.getEmail());
        b.setBasePrice(q.basePrice());
        b.setPriceAdjustPercent(q.percent());
        b.setPriceRulesNote(q.rules().isEmpty() ? null : String.join(", ", q.rules()));
        b.setTotalPrice(court);
        if (status == BookingStatus.CANCELLED) b.setCancelReason(note); else b.setNote(note);
        if (status == BookingStatus.COMPLETED) {
            b.setPointsEarned((int) (court / 10000));
            b.setCheckedInAt(LocalDateTime.of(date, start).minusMinutes(5 + Math.abs(code.hashCode() % 20)));
        }
        b.setPaymentMethod(paid ? PaymentMethod.BANK_TRANSFER : PaymentMethod.CASH);
        b.setPaymentStatus(paid ? PaymentStatus.SUCCESS : PaymentStatus.PENDING);
        b.setStatus(status);
        Booking saved = bookings.save(b);
        if (paid) {
            Payment p = new Payment();
            p.setUserId(who.getId());
            p.setBookingId(saved.getId());
            p.setAmount(court);
            p.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
            p.setStatus(PaymentStatus.SUCCESS);
            p.setTransactionCode("TXN-" + code);
            payments.save(p);
        }
    }
}
