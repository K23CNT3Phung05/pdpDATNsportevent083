package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminVenueService;
import sportevent083.DANTsportevent083.venue.dto.VenueResponse;
import sportevent083.DANTsportevent083.venue.dto.VenueUpdateRequest;
import sportevent083.DANTsportevent083.venue.service.VenueService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import java.util.Map;

import java.util.List;

@RestController
@RequestMapping("/api/admin/venues")
public class AdminVenueController {

    private final AdminVenueService venueService;
    private final sportevent083.DANTsportevent083.venue.service.VenueService ownerVenueService;

    public AdminVenueController(AdminVenueService venueService, VenueService ownerVenueService) {
        this.venueService = venueService;
        this.ownerVenueService = ownerVenueService;
    }

    @GetMapping
    public ResponseEntity<List<VenueResponse>> getAllVenues() {
        return ResponseEntity.ok(venueService.getAllVenues());
    }

    @GetMapping("/pending")
    public ResponseEntity<List<VenueResponse>> getPendingVenues() {
        return ResponseEntity.ok(venueService.getPendingVenues());
    }

    @PutMapping("/{id}/approval")
    public ResponseEntity<String> updateVenueStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        venueService.updateVenueStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái sân thành công!");
    }

    @PutMapping("/{id}")
    public ResponseEntity<VenueResponse> updateVenue(@PathVariable Long id, Authentication authentication, @RequestBody VenueUpdateRequest request) {
        return ResponseEntity.ok(ownerVenueService.updateVenue(id, authentication.getName(), request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteVenue(@PathVariable Long id, Authentication authentication) {
        ownerVenueService.deleteVenue(id, authentication.getName());
        return ResponseEntity.ok(Map.of("message", "Đã xóa cơ sở sân."));
    }
}
