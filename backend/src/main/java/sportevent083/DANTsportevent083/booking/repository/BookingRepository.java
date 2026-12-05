package sportevent083.DANTsportevent083.booking.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByUserId(Long userId);

    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);

    java.util.Optional<Booking> findByIdAndUserIdAndVenueId(Long id, Long userId, Long venueId);

    List<Booking> findByVenueId(Long venueId);

    List<Booking> findByVenueIdInOrderByCreatedAtDesc(List<Long> venueIds);

    List<Booking> findByVenueIdAndBookingDateAndStatusNot(Long venueId, LocalDate bookingDate, BookingStatus statusToExclude);

    boolean existsByVenueIdAndBookingDateAndStatusNotAndStartTimeLessThanAndEndTimeGreaterThan(
            Long venueId,
            LocalDate bookingDate,
            BookingStatus statusToExclude,
            LocalTime endTime,
            LocalTime startTime
    );
}
