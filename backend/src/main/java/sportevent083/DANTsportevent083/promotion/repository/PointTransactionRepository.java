package sportevent083.DANTsportevent083.promotion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sportevent083.DANTsportevent083.promotion.entity.PointTransaction;

import java.util.List;

public interface PointTransactionRepository extends JpaRepository<PointTransaction, Long> {
    List<PointTransaction> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);

    @Query("select coalesce(sum(p.points), 0) from PointTransaction p where p.userId = :userId")
    long balanceOf(@Param("userId") Long userId);

    /** Lifetime points earned (earn + bonus, minus reverted earnings); decides the member tier. */
    @Query("select coalesce(sum(p.points), 0) from PointTransaction p where p.userId = :userId and p.type <> :excluded")
    long sumExcluding(@Param("userId") Long userId, @Param("excluded") PointTransaction.Type excluded);

    default long lifetimeOf(Long userId) {
        return sumExcluding(userId, PointTransaction.Type.REDEEM);
    }

    boolean existsByBookingIdAndType(Long bookingId, PointTransaction.Type type);
}
