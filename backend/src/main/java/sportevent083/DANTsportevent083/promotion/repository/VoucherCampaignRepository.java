package sportevent083.DANTsportevent083.promotion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.promotion.entity.VoucherCampaign;

import java.util.List;

public interface VoucherCampaignRepository extends JpaRepository<VoucherCampaign, Long> {
    List<VoucherCampaign> findAllByOrderByCreatedAtDesc();
}
