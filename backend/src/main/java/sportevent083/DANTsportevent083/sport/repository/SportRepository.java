package sportevent083.DANTsportevent083.sport.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.sport.entity.Sport;

@Repository
public interface SportRepository extends JpaRepository<Sport, Long> {
    boolean existsByNameIgnoreCase(String name);
}