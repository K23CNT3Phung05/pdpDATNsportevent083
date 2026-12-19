package sportevent083.DANTsportevent083.promotion.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sportevent083.DANTsportevent083.promotion.service.VoucherSettlementService;

import java.util.List;

/** Monthly settlement of SportEvent vouchers: the platform pays venue owners back the discounts. */
@RestController
public class VoucherSettlementController {

    public record SettleRequest(Long ownerId, String month) { }

    private final VoucherSettlementService service;

    public VoucherSettlementController(VoucherSettlementService service) {
        this.service = service;
    }

    @GetMapping("/api/admin/voucher-settlements")
    public VoucherSettlementService.AdminSummary admin(@RequestParam(required = false) String month) {
        return service.adminSummary(month);
    }

    @PostMapping("/api/admin/voucher-settlements/settle")
    public VoucherSettlementService.AdminSummary settle(@RequestBody SettleRequest request) {
        if (request == null || request.ownerId() == null) throw new IllegalArgumentException("Thiếu chủ sân cần thanh toán.");
        return service.settle(request.ownerId(), request.month());
    }

    @GetMapping("/api/owner/voucher-settlements")
    public List<VoucherSettlementService.OwnerMonth> owner(Authentication auth) {
        return service.ownerView(auth.getName());
    }
}
