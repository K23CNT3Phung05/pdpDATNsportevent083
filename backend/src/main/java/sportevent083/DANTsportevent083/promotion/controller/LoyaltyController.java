package sportevent083.DANTsportevent083.promotion.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.LoyaltySummary;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.RedeemRequest;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.VoucherResponse;
import sportevent083.DANTsportevent083.promotion.service.LoyaltyService;

import java.util.List;

@RestController
@RequestMapping("/api/loyalty")
public class LoyaltyController {

    private final LoyaltyService loyaltyService;

    public LoyaltyController(LoyaltyService loyaltyService) {
        this.loyaltyService = loyaltyService;
    }

    @GetMapping("/me")
    public LoyaltySummary me(Authentication authentication) {
        return loyaltyService.summary(PricingController.email(authentication));
    }

    /** Vouchers that can be applied right now (for the booking form). */
    @GetMapping("/vouchers")
    public List<VoucherResponse> vouchers(Authentication authentication) {
        return loyaltyService.usableVouchers(PricingController.email(authentication));
    }

    @PostMapping("/redeem")
    public VoucherResponse redeem(Authentication authentication, @Valid @RequestBody RedeemRequest request) {
        return loyaltyService.redeem(PricingController.email(authentication), request.rewardId());
    }
}
