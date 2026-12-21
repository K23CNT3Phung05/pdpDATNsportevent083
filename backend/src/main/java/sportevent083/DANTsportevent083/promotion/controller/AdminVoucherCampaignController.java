package sportevent083.DANTsportevent083.promotion.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.promotion.service.VoucherCampaignService;
import sportevent083.DANTsportevent083.promotion.service.VoucherCampaignService.CampaignRequest;
import sportevent083.DANTsportevent083.promotion.service.VoucherCampaignService.CampaignView;
import sportevent083.DANTsportevent083.promotion.service.VoucherCampaignService.Preview;

import java.util.List;

/** Admin only (secured by /api/admin/**): send and withdraw voucher promotions. */
@RestController
@RequestMapping("/api/admin/voucher-campaigns")
public class AdminVoucherCampaignController {

    private final VoucherCampaignService service;

    public AdminVoucherCampaignController(VoucherCampaignService service) {
        this.service = service;
    }

    // CN: Admin - danh sách các đợt tặng voucher
    @GetMapping
    public List<CampaignView> list() {
        return service.list();
    }

    /** How many customers a campaign would reach, before sending it. */
    // CN: Admin - xem trước số khách sẽ nhận voucher
    @PostMapping("/preview")
    public Preview preview(@RequestBody CampaignRequest request) {
        return service.preview(request);
    }

    // CN: Admin - tạo đợt và phát voucher cho khách
    @PostMapping
    public CampaignView create(Authentication auth, @RequestBody CampaignRequest request) {
        return service.create(auth.getName(), request);
    }

    // CN: Admin - thu hồi các voucher chưa dùng của một đợt
    @PutMapping("/{id}/revoke")
    public CampaignView revoke(@PathVariable Long id) {
        return service.revoke(id);
    }
}
