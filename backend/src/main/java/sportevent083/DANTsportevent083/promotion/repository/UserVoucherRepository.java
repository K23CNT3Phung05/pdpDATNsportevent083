package sportevent083.DANTsportevent083.promotion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.promotion.entity.UserVoucher;

import java.util.List;
import java.util.Optional;

public interface UserVoucherRepository extends JpaRepository<UserVoucher, Long> {
    List<UserVoucher> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<UserVoucher> findByCodeIgnoreCase(String code);
    Optional<UserVoucher> findByUsedBookingId(Long bookingId);
    boolean existsByUserIdAndSource(Long userId, String source);
    boolean existsByCode(String code);
    List<UserVoucher> findByCampaignId(Long campaignId);
}
