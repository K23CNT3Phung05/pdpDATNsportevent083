package sportevent083.DANTsportevent083.pickup.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.pickup.entity.PickupGame;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PickupGameRepository extends JpaRepository<PickupGame, Long> {

    List<PickupGame> findByPlayDateGreaterThanEqualAndStatusInOrderByPlayDateAscStartTimeAsc(LocalDate from, Collection<PickupGame.Status> statuses);

    List<PickupGame> findByHostIdOrderByPlayDateDescStartTimeDesc(Long hostId);

    Optional<PickupGame> findFirstByBookingIdAndStatusIn(Long bookingId, Collection<PickupGame.Status> statuses);

    List<PickupGame> findByBookingId(Long bookingId);

    List<PickupGame> findByVenueIdAndPlayDateGreaterThanEqualAndStatusIn(Long venueId, LocalDate from, Collection<PickupGame.Status> statuses);
}
