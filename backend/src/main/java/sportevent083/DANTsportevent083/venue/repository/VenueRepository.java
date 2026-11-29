package sportevent083.DANTsportevent083.venue.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;

import java.util.List;

@Repository
public interface VenueRepository extends JpaRepository<Venue, Long> {

    List<Venue> findByStatus(VenueStatus status);

    List<Venue> findByOwnerId(Long ownerId);

    List<Venue> findByStatusAndNameContainingIgnoreCase(VenueStatus status, String keyword);
}