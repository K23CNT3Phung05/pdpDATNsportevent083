package sportevent083.DANTsportevent083.promotion.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.LoyaltySummary;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.RedeemRequest;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.VoucherResponse;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;

import java.util.List;

// CN: API điểm thưởng, hạng thành viên, đổi điểm lấy voucher
@RestController
@RequestMapping("/api/loyalty")
public class LoyaltyController {

    private final LoyaltyService loyaltyService;

    public LoyaltyController(LoyaltyService loyaltyService) {
        this.loyaltyService = loyaltyService;
    }

    // CN: Diem thuong - diem, hang thanh vien cua toi
    @GetMapping("/me")
    public LoyaltySummary me(Authentication authentication) {
        return loyaltyService.summary(PricingController.email(authentication));
    }

    /** Vouchers that can be applied right now (for the booking form). */
    // CN: Diem thuong - voucher cua toi
    @GetMapping("/vouchers")
    public List<VoucherResponse> vouchers(Authentication authentication) {
        return loyaltyService.usableVouchers(PricingController.email(authentication));
    }

    // CN: Diem thuong - doi diem lay voucher
    @PostMapping("/redeem")
    public VoucherResponse redeem(Authentication authentication, @Valid @RequestBody RedeemRequest request) {
        return loyaltyService.redeem(PricingController.email(authentication), request.rewardId());
    }
}
