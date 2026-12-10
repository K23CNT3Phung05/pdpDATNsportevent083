package sportevent083.DANTsportevent083.venue.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.venue.entity.VenueBlock;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface VenueBlockRepository extends JpaRepository<VenueBlock, Long> {
    List<VenueBlock> findByVenueIdAndBlockDate(Long venueId, LocalDate blockDate);

    List<VenueBlock> findByBlockDate(LocalDate blockDate);

    List<VenueBlock> findByVenueIdInAndBlockDateBetweenOrderByBlockDateAscTimeSlotAsc(Collection<Long> venueIds, LocalDate from, LocalDate to);
}
