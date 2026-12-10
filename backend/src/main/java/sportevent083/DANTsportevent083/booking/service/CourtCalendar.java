package sportevent083.DANTsportevent083.booking.service;

import org.springframework.stereotype.Component;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueBlock;
import sportevent083.DANTsportevent083.venue.repository.VenueBlockRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * Which courts of a venue are taken in a time range on one day. The single place that answers
 * "is this slot free?" for bookings, the price list, owner blocks and organizer rentals, so they never disagree.
 *
 * A booking takes its own court (old bookings without a court number take court 1). A block without a court
 * number closes every court; with one it closes that court only. Overlap is by time, not by slot label.
 */
@Component
public class CourtCalendar {

    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");

    private final BookingRepository bookings;
    private final VenueBlockRepository blocks;

    public CourtCalendar(BookingRepository bookings, VenueBlockRepository blocks) {
        this.bookings = bookings;
        this.blocks = blocks;
    }

    /** One day of one venue: its live bookings and blocks, loaded once and asked many times. */
    public record Day(Venue venue, List<Booking> bookings, List<VenueBlock> blocks) {

        public int courtCount() {
            return venue.courtList().size();
        }

        /** 1-based courts taken (booked or blocked) during [start, end). */
        public Set<Integer> taken(LocalTime start, LocalTime end) {
            Set<Integer> taken = new TreeSet<>();
            int courts = courtCount();
            java.time.LocalDateTime now = java.time.LocalDateTime.now();
            for (Booking b : bookings) {
                if (b.getStatus() == BookingStatus.CANCELLED) continue;
                // A deposit hold that ran out frees its court at once, before the clean-up job cancels it.
                if (b.getStatus() == BookingStatus.PENDING && b.getHoldUntil() != null && b.getTransferClaimedAt() == null
                        && now.isAfter(b.getHoldUntil())) continue;
                if (b.getStartTime().isBefore(end) && b.getEndTime().isAfter(start)) {
                    taken.add(b.getCourtNo() == null ? 1 : b.getCourtNo());
                }
            }
            String label = start.format(HM) + " - " + end.format(HM);
            for (VenueBlock bl : blocks) {
                if (!bl.covers(label) && !overlapsLabel(bl.getTimeSlot(), start, end)) continue;
                if (bl.getCourtNo() == null) {
                    for (int c = 1; c <= courts; c++) taken.add(c);
                } else {
                    taken.add(bl.getCourtNo());
                }
            }
            return taken;
        }

        public List<Integer> free(LocalTime start, LocalTime end) {
            Set<Integer> taken = taken(start, end);
            List<Integer> free = new ArrayList<>();
            for (int c = 1; c <= courtCount(); c++) if (!taken.contains(c)) free.add(c);
            return free;
        }

        /** True when the whole venue is closed for the range (a block without a court number). */
        public boolean venueBlocked(LocalTime start, LocalTime end) {
            String label = start.format(HM) + " - " + end.format(HM);
            return blocks.stream().anyMatch(bl -> bl.getCourtNo() == null && (bl.covers(label) || overlapsLabel(bl.getTimeSlot(), start, end)));
        }

        public Booking bookingOn(int courtNo, LocalTime start, LocalTime end) {
            return bookings.stream()
                    .filter(b -> b.getStatus() != BookingStatus.CANCELLED)
                    .filter(b -> (b.getCourtNo() == null ? 1 : b.getCourtNo()) == courtNo)
                    .filter(b -> b.getStartTime().isBefore(end) && b.getEndTime().isAfter(start))
                    .findFirst().orElse(null);
        }
    }

    public Day day(Venue venue, LocalDate date) {
        return new Day(venue,
                bookings.findByVenueIdAndBookingDateAndStatusNot(venue.getId(), date, BookingStatus.CANCELLED),
                blocks.findByVenueIdAndBlockDate(venue.getId(), date));
    }

    /**
     * The court a new booking gets: the requested one if it is free, otherwise (no request) the first free court.
     * Throws with a customer-readable message when nothing fits.
     */
    public int pickCourt(Venue venue, LocalDate date, LocalTime start, LocalTime end, Integer wanted) {
        Day day = day(venue, date);
        int courts = day.courtCount();
        if (day.venueBlocked(start, end)) {
            throw new IllegalStateException("Chủ sân đã tạm khóa khung giờ này (bảo trì hoặc giữ chỗ). Vui lòng chọn khung giờ khác.");
        }
        List<Integer> free = day.free(start, end);
        if (wanted != null) {
            if (wanted < 1 || wanted > courts) throw new IllegalArgumentException("Sân con đã chọn không tồn tại.");
            if (!free.contains(wanted)) {
                throw new IllegalStateException(venue.courtName(wanted) + " đã có người đặt khung giờ này."
                        + (free.isEmpty() ? " Các sân khác cũng đã kín." : " Còn trống: " + names(venue, free) + "."));
            }
            return wanted;
        }
        if (free.isEmpty()) {
            throw new IllegalStateException(courts > 1
                    ? "Khung giờ này đã kín cả " + courts + " sân. Vui lòng chọn khung giờ khác."
                    : "Khung giờ này đã có người đặt lịch. Vui lòng chọn khung giờ khác.");
        }
        return free.get(0);
    }

    public static String names(Venue venue, List<Integer> courts) {
        return String.join(", ", courts.stream().map(venue::courtName).toList());
    }

    /** A block stored with a slot label ("17:00 - 18:30") also closes any other range that overlaps it. */
    static boolean overlapsLabel(String label, LocalTime start, LocalTime end) {
        if (label == null || VenueBlock.WHOLE_DAY.equals(label)) return VenueBlock.WHOLE_DAY.equals(label);
        String[] p = label.split("-");
        if (p.length != 2) return false;
        try {
            LocalTime s = LocalTime.parse(p[0].trim(), HM), e = LocalTime.parse(p[1].trim(), HM);
            return s.isBefore(end) && e.isAfter(start);
        } catch (RuntimeException ex) {
            return false;
        }
    }
}
