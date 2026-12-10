package sportevent083.DANTsportevent083.booking.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.booking.entity.BookingLog;

import java.util.List;

public interface BookingLogRepository extends JpaRepository<BookingLog, Long> {
    List<BookingLog> findByBookingIdOrderByCreatedAtAscIdAsc(Long bookingId);
}
