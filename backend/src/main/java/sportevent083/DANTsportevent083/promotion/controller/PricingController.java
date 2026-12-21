package sportevent083.DANTsportevent083.promotion.controller;

import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.service.BookingService;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.PriceRuleRequest;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.PriceRuleResponse;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.Quote;
import sportevent083.DANTsportevent083.promotion.dto.PromotionDtos.VenuePricing;
import sportevent083.DANTsportevent083.promotion.service.PricingService;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

// CN: API bảng giá theo khung giờ của chủ sân và báo giá cho khách
@RestController
public class PricingController {

    private final PricingService pricingService;
    private final BookingService bookingService;

    public PricingController(PricingService pricingService, BookingService bookingService) {
        this.pricingService = pricingService;
        this.bookingService = bookingService;
    }

    /** Public: every slot of a venue on a date with its final price and whether it is still free. */
    // CN: Gia - bang gia theo khung gio cua mot san
    @GetMapping("/api/pricing/venues/{venueId}")
    public VenuePricing venuePricing(@PathVariable Long venueId,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return pricingService.venuePricing(venueId, date);
    }

    /** Public: that day's price list for every bookable venue in one response (used by the venue search page). */
    // CN: Gia - gia cua nhieu san
    @GetMapping("/api/pricing/venues")
    public List<VenuePricing> allVenuePricing(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return pricingService.allVenuePricing(date);
    }

    /** Public (voucher needs login): price breakdown for one slot. */
    // CN: Gia - tinh tien mot lich (gia khung gio + voucher)
    @GetMapping("/api/pricing/quote")
    public Quote quote(Authentication authentication,
                       @RequestParam Long venueId,
                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                       @RequestParam String slot,
                       @RequestParam(required = false) String voucherCode,
                       @RequestParam(required = false) Double shopTotal) {
        String email = authentication == null ? null : authentication.getName();
        return bookingService.quote(email, venueId, date, slot, voucherCode, shopTotal);
    }

    // CN: Chu san - xem quy tac gia
    @GetMapping("/api/owner/venues/{venueId}/price-rules")
    public List<PriceRuleResponse> list(Authentication authentication, @PathVariable Long venueId) {
        return pricingService.listForOwner(email(authentication), venueId);
    }

    // CN: Chu san - them quy tac gia
    @PostMapping("/api/owner/venues/{venueId}/price-rules")
    public ResponseEntity<PriceRuleResponse> create(Authentication authentication, @PathVariable Long venueId,
                                                    @Valid @RequestBody PriceRuleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pricingService.create(email(authentication), venueId, request));
    }

    /** Adds the suggested weekday-morning / evening / weekend rules when the venue has none yet. */
    // CN: Chu san - tao quy tac gia mac dinh
    @PostMapping("/api/owner/venues/{venueId}/price-rules/defaults")
    public List<PriceRuleResponse> defaults(Authentication authentication, @PathVariable Long venueId) {
        String email = email(authentication);
        pricingService.listForOwner(email, venueId);
        pricingService.seedDefaults(venueId);
        return pricingService.listForOwner(email, venueId);
    }

    // CN: Chu san - sua quy tac gia
    @PutMapping("/api/owner/price-rules/{id}")
    public PriceRuleResponse update(Authentication authentication, @PathVariable Long id,
                                    @Valid @RequestBody PriceRuleRequest request) {
        return pricingService.update(email(authentication), id, request);
    }

    // CN: Chu san - xoa quy tac gia
    @DeleteMapping("/api/owner/price-rules/{id}")
    public Map<String, Object> delete(Authentication authentication, @PathVariable Long id) {
        pricingService.delete(email(authentication), id);
        return Map.of("deleted", true);
    }

    static String email(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || authentication.getName() == null
                || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        }
        return authentication.getName().trim();
    }
}
