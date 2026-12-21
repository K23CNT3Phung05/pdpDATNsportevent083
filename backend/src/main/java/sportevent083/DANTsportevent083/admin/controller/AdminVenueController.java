package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminVenueService;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.dto.VenueUpdateRequest;
import sportevent083.DANTsportevent083.venue.service.VenueService;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Map;

// CN: API admin duyệt sân, tạm ẩn sân kèm lý do
@RestController
@RequestMapping("/api/admin/venues")
public class AdminVenueController {

    private final AdminVenueService venueService;
    private final sportevent083.DANTsportevent083.venue.service.VenueService ownerVenueService;

    public AdminVenueController(AdminVenueService venueService, VenueService ownerVenueService) {
        this.venueService = venueService;
        this.ownerVenueService = ownerVenueService;
    }

    // CN: Admin - danh sach san
    @GetMapping
    public ResponseEntity<List<VenueResponse>> getAllVenues() {
        return ResponseEntity.ok(venueService.getAllVenues());
    }

    // CN: Admin - duyet/tu choi san
    @PutMapping("/{id}/approval")
    public ResponseEntity<String> updateVenueStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        venueService.updateVenueStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái sân thành công!");
    }

    /** Body: {"reason": "..."} — take an approved venue off the public listing; bookings already made are kept. */
    // CN: Admin - tam an san vi pham
    @PutMapping("/{id}/hide")
    public ResponseEntity<VenueResponse> hideVenue(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(venueService.hideVenue(id, body == null ? null : body.get("reason")));
    }

    // CN: Admin - sua thong tin san
    @PutMapping("/{id}")
    public ResponseEntity<VenueResponse> updateVenue(@PathVariable Long id, Authentication authentication, @RequestBody VenueUpdateRequest request) {
        return ResponseEntity.ok(ownerVenueService.updateVenue(id, authentication.getName(), request));
    }

    // CN: Admin - xoa san
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteVenue(@PathVariable Long id, Authentication authentication) {
        ownerVenueService.deleteVenue(id, authentication.getName());
        return ResponseEntity.ok(Map.of("message", "Đã xóa cơ sở sân."));
    }
}
