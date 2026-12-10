package sportevent083.DANTsportevent083.booking.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Background jobs: auto-cancel bookings nobody confirmed in time and remind players before they play. */
@Component
public class BookingScheduler {

    private static final Logger log = LoggerFactory.getLogger(BookingScheduler.class);
    private final BookingService bookingService;

    public BookingScheduler(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    // Every minute, so a deposit hold is released close to its deadline.
    @Scheduled(initialDelay = 30_000, fixedDelay = 60_000)
    public void run() {
        try {
            int expired = bookingService.expireUnconfirmed();
            int reminded = bookingService.sendReminders();
            if (expired + reminded > 0) log.info("Booking jobs: {} auto-cancelled, {} reminders sent", expired, reminded);
        } catch (RuntimeException e) {
            log.warn("Booking jobs failed: {}", e.getMessage());
        }
    }
}
