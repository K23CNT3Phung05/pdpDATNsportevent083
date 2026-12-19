package sportevent083.DANTsportevent083.booking;

import org.junit.jupiter.api.Test;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.*;

/** Customers cannot cancel close to the start: the court could not be resold. */
class BookingCancelWindowTest {

    private static final LocalDateTime START = LocalDateTime.of(LocalDate.of(2027, 3, 10), LocalTime.of(18, 0));

    private static Booking booking(BookingStatus status, LocalDateTime createdAt) {
        Booking b = new Booking();
        b.setStatus(status);
        b.setBookingDate(START.toLocalDate());
        b.setStartTime(START.toLocalTime());
        b.setCreatedAt(createdAt);
        return b;
    }

    @Test
    void bookedWellAheadCancelsUntilTheNoticeBeforeStart() {
        BookingResponse.cancelBeforeHours = 3;
        assertEquals(START.minusHours(3), BookingResponse.cancellableUntil(booking(BookingStatus.CONFIRMED, START.minusDays(2))));
    }

    @Test
    void waitingForDepositFollowsTheSameNotice() {
        BookingResponse.cancelBeforeHours = 3;
        // Used to be cancellable right up to the start.
        assertEquals(START.minusHours(3), BookingResponse.cancellableUntil(booking(BookingStatus.PENDING, START.minusDays(2))));
    }

    @Test
    void lastMinuteBookingGetsAShortGraceButNotInsideTheLastHour() {
        BookingResponse.cancelBeforeHours = 3;
        LocalDateTime twoHoursBefore = START.minusHours(2);
        assertEquals(twoHoursBefore.plusMinutes(15), BookingResponse.cancellableUntil(booking(BookingStatus.CONFIRMED, twoHoursBefore)));
        LocalDateTime fortyMinutesBefore = START.minusMinutes(40);
        LocalDateTime until = BookingResponse.cancellableUntil(booking(BookingStatus.CONFIRMED, fortyMinutesBefore));
        assertTrue(until.isBefore(fortyMinutesBefore), "a booking made 40 minutes before start cannot be cancelled at all");
    }

    @Test
    void finishedOrCancelledBookingsCannotBeCancelled() {
        assertNull(BookingResponse.cancellableUntil(booking(BookingStatus.COMPLETED, START.minusDays(1))));
        assertNull(BookingResponse.cancellableUntil(booking(BookingStatus.CANCELLED, START.minusDays(1))));
    }
}
