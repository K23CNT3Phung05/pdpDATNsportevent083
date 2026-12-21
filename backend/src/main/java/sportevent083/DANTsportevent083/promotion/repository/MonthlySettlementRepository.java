package sportevent083.DANTsportevent083.promotion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.promotion.entity.MonthlySettlement;

import java.util.List;
import java.util.Optional;

public interface MonthlySettlementRepository extends JpaRepository<MonthlySettlement, Long> {
    List<MonthlySettlement> findByMonth(String month);
    List<MonthlySettlement> findByOwnerId(Long ownerId);
    Optional<MonthlySettlement> findByOwnerIdAndMonth(Long ownerId, String month);
}
