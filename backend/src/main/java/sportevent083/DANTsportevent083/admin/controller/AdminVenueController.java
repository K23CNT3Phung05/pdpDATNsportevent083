package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminVenueService;

@RestController
@RequestMapping("/api/admin/venues")
@CrossOrigin(origins = "http://localhost:8080")
public class AdminVenueController {

    private final AdminVenueService venueService;

    public AdminVenueController(AdminVenueService venueService) {
        this.venueService = venueService;
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingVenues() {
        return ResponseEntity.ok(venueService.getPendingVenues());
    }

    @PutMapping("/{id}/approval")
    public ResponseEntity<String> updateVenueStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        venueService.updateVenueStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái sân thành công!");
    }
}