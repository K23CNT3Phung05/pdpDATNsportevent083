package sportevent083.DANTsportevent083.promotion.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.promotion.service.PlatformFeeService;
import sportevent083.DANTsportevent083.promotion.service.PlatformFeeService.FeeRequest;
import sportevent083.DANTsportevent083.promotion.service.PlatformFeeService.Fees;
import sportevent083.DANTsportevent083.promotion.service.PlatformFeeService.MonthSummary;
import sportevent083.DANTsportevent083.promotion.service.PlatformFeeService.OwnerMonth;

import java.util.List;

/** Platform fee and monthly settlement. /api/admin/** is admin only, /api/owner/** owner only (SecurityConfig). */
@RestController
public class PlatformFeeController {

    public record SettleRequest(Long ownerId, String month) { }

    private final PlatformFeeService service;

    public PlatformFeeController(PlatformFeeService service) {
        this.service = service;
    }

    // CN: Admin - xem mức phí nền tảng và tài khoản nhận phí
    @GetMapping("/api/admin/platform-fees")
    public Fees fees() {
        return service.fees();
    }

    // CN: Admin - sửa mức phí (0–20%) và tài khoản nhận phí
    @PutMapping("/api/admin/platform-fees")
    public Fees updateFees(@RequestBody FeeRequest request) {
        return service.updateFees(request);
    }

    // CN: Admin - đối soát một tháng: phí, voucher, lợi nhuận, từng chủ sân
    @GetMapping("/api/admin/settlements")
    public MonthSummary month(@RequestParam(required = false) String month) {
        return service.adminMonth(month);
    }

    // CN: Admin - xác nhận đã đối soát tháng của một chủ sân
    @PostMapping("/api/admin/settlements/settle")
    public MonthSummary settle(Authentication auth, @RequestBody SettleRequest request) {
        return service.settle(auth.getName(), request.ownerId(), request.month());
    }

    // CN: Chủ sân - đối soát 12 tháng gần nhất của mình
    @GetMapping("/api/owner/settlements")
    public List<OwnerMonth> mine(Authentication auth) {
        return service.ownerMonths(auth.getName());
    }

    /** Rates shown to owners and partners before they join. */
    // CN: Chủ sân - xem mức phí nền tảng hiện hành
    @GetMapping("/api/owner/platform-fees")
    public Fees ownerFees() {
        Fees f = service.fees();
        return new Fees(f.bookingFeePercent(), f.shopFeePercent(), null, f.bankName(), f.bankAccountNo(), f.bankAccountName(), f.hasBank());
    }
}
