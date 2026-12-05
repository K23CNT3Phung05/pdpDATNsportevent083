package sportevent083.DANTsportevent083.booking.controller;

import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.dto.BookingCreateRequest;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.dto.BookingStatusUpdateRequest;
import sportevent083.DANTsportevent083.booking.service.BookingService;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    public ResponseEntity<BookingResponse> createBooking(
            Authentication authentication,
            @Valid @RequestBody BookingCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        BookingResponse response = bookingService.createBooking(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/my-bookings")
    public ResponseEntity<List<BookingResponse>> getMyBookings(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<BookingResponse> bookings = bookingService.getMyBookings(email);
        return ResponseEntity.ok(bookings);
    }

    @GetMapping("/owner-bookings")
    public ResponseEntity<List<BookingResponse>> getOwnerBookings(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(bookingService.getOwnerBookings(email));
    }

    @GetMapping("/venue/{venueId}/booked-slots")
    public ResponseEntity<List<String>> getBookedSlots(
            @PathVariable Long venueId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(bookingService.getBookedSlots(venueId, date));
    }

    @RequestMapping(value = "/{id}/cancel", method = {RequestMethod.PUT, RequestMethod.PATCH})
    public ResponseEntity<BookingResponse> cancelBooking(
            Authentication authentication,
            @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        BookingResponse response = bookingService.cancelBooking(id, email);
        return ResponseEntity.ok(response);
    }

    @RequestMapping(value = "/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    public ResponseEntity<BookingResponse> updateBookingStatus(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody BookingStatusUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(bookingService.updateBookingStatus(id, email, request));
    }

    private String requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        }
        return authentication.getName().trim();
    }
}
