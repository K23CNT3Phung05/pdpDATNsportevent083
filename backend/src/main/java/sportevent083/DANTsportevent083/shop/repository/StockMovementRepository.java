package sportevent083.DANTsportevent083.shop.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.shop.entity.StockMovement;

import java.util.Collection;
import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {
    List<StockMovement> findTop200ByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    List<StockMovement> findTop300ByProductIdInOrderByCreatedAtDescIdDesc(Collection<Long> productIds);
}
