package sportevent083.DANTsportevent083.booking.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.service.CheckInService;
import sportevent083.DANTsportevent083.booking.service.CheckInService.Lookup;

/** Court owner checks customers in at the counter by scanning the booking QR code or typing the code. */
@RestController
@RequestMapping("/api/owner/check-in")
public class OwnerCheckInController {
    private final CheckInService checkInService;

    public OwnerCheckInController(CheckInService checkInService) {
        this.checkInService = checkInService;
    }

    public record CheckInRequest(String code, Boolean collectPayment) {}

    // CN: Check-in - tim lich theo ten/SDT/ma lich
    @GetMapping
    public Lookup lookup(Authentication auth, @RequestParam String code) {
        return checkInService.lookup(auth.getName(), code);
    }

    // CN: Check-in - danh dau khach da den
    @PostMapping
    public BookingResponse checkIn(Authentication auth, @RequestBody CheckInRequest request) {
        return checkInService.checkIn(auth.getName(), request == null ? null : request.code(),
                request != null && Boolean.TRUE.equals(request.collectPayment()));
    }

    /** Undo a check-in marked by mistake (same day, booking not completed yet). */
    // CN: Check-in - huy check-in nham
    @DeleteMapping("/{bookingId}")
    public BookingResponse undo(Authentication auth, @PathVariable Long bookingId) {
        return checkInService.undoCheckIn(auth.getName(), bookingId);
    }
}
