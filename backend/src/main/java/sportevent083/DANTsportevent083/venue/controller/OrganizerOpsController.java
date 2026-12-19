package sportevent083.DANTsportevent083.venue.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.RentalRequest;
import sportevent083.DANTsportevent083.venue.service.VenueOpsService.RentalView;

import java.util.List;

/** Organizers rent courts from owners for their matches; the owner decides. */
@RestController
@RequestMapping("/api/organizer")
public class OrganizerOpsController {
    private final VenueOpsService ops;

    public OrganizerOpsController(VenueOpsService ops) {
        this.ops = ops;
    }

    @GetMapping("/rental-requests")
    public List<RentalView> mine(Authentication auth) {
        return ops.organizerRentals(auth.getName());
    }

    @PostMapping("/rental-requests")
    public List<RentalView> request(Authentication auth, @RequestBody RentalRequest request) {
        return ops.requestRental(auth.getName(), request);
    }

    @PutMapping("/rental-requests/{id}/cancel")
    public RentalView cancel(Authentication auth, @PathVariable Long id) {
        return ops.cancelRental(auth.getName(), id);
    }
}
