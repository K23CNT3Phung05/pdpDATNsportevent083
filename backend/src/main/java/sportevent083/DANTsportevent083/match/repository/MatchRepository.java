package sportevent083.DANTsportevent083.match.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.match.entity.MatchEntity;

@Repository
public interface MatchRepository extends JpaRepository<MatchEntity, Long> {
}