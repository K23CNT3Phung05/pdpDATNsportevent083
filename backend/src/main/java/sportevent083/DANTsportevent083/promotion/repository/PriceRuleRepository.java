package sportevent083.DANTsportevent083.promotion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.promotion.entity.PriceRule;

import java.util.List;

public interface PriceRuleRepository extends JpaRepository<PriceRule, Long> {
    List<PriceRule> findByVenueIdOrderByIdAsc(Long venueId);
    List<PriceRule> findByVenueIdAndActiveTrue(Long venueId);
    List<PriceRule> findByActiveTrue();
    boolean existsByVenueId(Long venueId);
}
