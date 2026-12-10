package sportevent083.DANTsportevent083.venue.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.venue.entity.VenueRentalRequest;

import java.util.Collection;
import java.util.List;

public interface VenueRentalRequestRepository extends JpaRepository<VenueRentalRequest, Long> {
    List<VenueRentalRequest> findByVenueIdInOrderByCreatedAtDesc(Collection<Long> venueIds);

    List<VenueRentalRequest> findByOrganizerIdOrderByCreatedAtDesc(Long organizerId);
}
