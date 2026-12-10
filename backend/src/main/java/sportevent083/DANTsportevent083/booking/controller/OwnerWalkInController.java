package sportevent083.DANTsportevent083.booking.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.service.BookingService;

/** Court owner books a free slot for a customer who phoned or came to the counter. */
@RestController
@RequestMapping("/api/owner/walk-in-bookings")
public class OwnerWalkInController {
    private final BookingService bookingService;

    public OwnerWalkInController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(Authentication auth, @RequestBody BookingService.WalkInRequest request) {
        return bookingService.createWalkIn(auth.getName(), request);
    }
}
