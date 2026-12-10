package sportevent083.DANTsportevent083.venue.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.venue.entity.VenueReview;

import java.util.List;
import java.util.Optional;

@Repository
public interface VenueReviewRepository extends JpaRepository<VenueReview, Long> {
    List<VenueReview> findByVenueIdOrderByCreatedAtDesc(Long venueId);
    List<VenueReview> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<VenueReview> findByBookingId(Long bookingId);
    List<VenueReview> findAllByOrderByCreatedAtDesc();

    @Query("select count(r) from VenueReview r where r.venueId = :venueId and (r.hidden is null or r.hidden = false)")
    long countByVenueId(@Param("venueId") Long venueId);

    @Query("select avg(r.rating) from VenueReview r where r.venueId = :venueId and (r.hidden is null or r.hidden = false)")
    Double averageRatingByVenueId(@Param("venueId") Long venueId);
}

