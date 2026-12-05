package sportevent083.DANTsportevent083.venue.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.venue.entity.VenueFavorite;

import java.util.List;
import java.util.Optional;

@Repository
public interface VenueFavoriteRepository extends JpaRepository<VenueFavorite, Long> {
    List<VenueFavorite> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<VenueFavorite> findByUserIdAndVenueId(Long userId, Long venueId);
    void deleteByUserIdAndVenueId(Long userId, Long venueId);
}

