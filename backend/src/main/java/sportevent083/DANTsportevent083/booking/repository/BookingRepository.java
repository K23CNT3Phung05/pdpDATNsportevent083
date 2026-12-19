package sportevent083.DANTsportevent083.booking.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByUserId(Long userId);

    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);

    java.util.Optional<Booking> findByIdAndUserIdAndVenueId(Long id, Long userId, Long venueId);

    List<Booking> findByVenueId(Long venueId);

    java.util.Optional<Booking> findByBookingCodeIgnoreCase(String bookingCode);

    long countByUserIdAndStatus(Long userId, BookingStatus status);

    long countByUserIdAndStatusNot(Long userId, BookingStatus status);

    /** Completed bookings with a voucher discount played in the period: what SportEvent owes the venue owners. */
    @org.springframework.data.jpa.repository.Query("select b from Booking b where b.discountAmount > 0 and b.status = :status"
            + " and b.bookingDate between :from and :to order by b.bookingDate, b.id")
    List<Booking> findVoucherBookings(@org.springframework.data.repository.query.Param("status") BookingStatus status,
                                      @org.springframework.data.repository.query.Param("from") java.time.LocalDate from,
                                      @org.springframework.data.repository.query.Param("to") java.time.LocalDate to);

    /** All completed bookings with a voucher discount at these venues (owner's view of the settlement). */
    @org.springframework.data.jpa.repository.Query("select b from Booking b where b.discountAmount > 0 and b.status = :status"
            + " and b.venueId in :venueIds order by b.bookingDate desc, b.id desc")
    List<Booking> findVoucherBookingsAtVenues(@org.springframework.data.repository.query.Param("status") BookingStatus status,
                                              @org.springframework.data.repository.query.Param("venueIds") java.util.Collection<Long> venueIds);

    List<Booking> findByStatusAndBookingDate(BookingStatus status, LocalDate date);

    List<Booking> findByStatus(BookingStatus status);

    List<Booking> findBySeriesCode(String seriesCode);

    List<Booking> findByVenueIdInOrderByCreatedAtDesc(List<Long> venueIds);

    List<Booking> findByVenueIdAndBookingDateAndStatusNot(Long venueId, LocalDate bookingDate, BookingStatus statusToExclude);

    List<Booking> findByBookingDateAndStatusNot(LocalDate bookingDate, BookingStatus statusToExclude);
}
