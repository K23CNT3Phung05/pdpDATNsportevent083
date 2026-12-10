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

    /** Weekly recurring booking: same slot every week for repeatWeeks weeks (all or nothing). */
    @PostMapping("/recurring")
    public ResponseEntity<List<BookingResponse>> createRecurring(
            Authentication authentication,
            @Valid @RequestBody BookingCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.createRecurring(email, request));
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

    /** History of one booking (who changed what, when): the customer, the venue owner or an admin. */
    @GetMapping("/{id}/logs")
    public ResponseEntity<List<BookingService.LogEntry>> getLogs(Authentication authentication, @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(bookingService.getLogs(id, email));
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
            @PathVariable Long id,
            @RequestBody(required = false) java.util.Map<String, String> body) {
        String email = requireAuthenticatedUser(authentication);
        String reason = body == null ? null : body.get("reason");
        BookingResponse response = bookingService.cancelBooking(id, email, reason);
        return ResponseEntity.ok(response);
    }

    /** Customer: change the note for the venue. Body: {"note": "..."} (empty clears it). */
    @PutMapping("/{id}/note")
    public ResponseEntity<BookingResponse> updateNote(Authentication authentication, @PathVariable Long id,
                                                      @RequestBody(required = false) java.util.Map<String, String> body) {
        return ResponseEntity.ok(bookingService.updateNote(id, requireAuthenticatedUser(authentication), body == null ? null : body.get("note")));
    }

    @RequestMapping(value = "/{id}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    public ResponseEntity<BookingResponse> updateBookingStatus(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody BookingStatusUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(bookingService.updateBookingStatus(id, email, request));
    }

    /** Bank account, exact amount, transfer content and VietQR payload for paying this booking. */
    @GetMapping("/{id}/transfer")
    public ResponseEntity<sportevent083.DANTsportevent083.payment.dto.TransferInfo> transferInfo(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(bookingService.transferInfo(id, requireAuthenticatedUser(authentication)));
    }

    /** Customer: "I have transferred the deposit". */
    @PostMapping("/{id}/transfer-claim")
    public ResponseEntity<BookingResponse> claimTransfer(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(bookingService.claimTransfer(id, requireAuthenticatedUser(authentication)));
    }

    /** Owner: the deposit arrived in the account. */
    @PostMapping("/{id}/deposit/confirm")
    public ResponseEntity<BookingResponse> confirmDeposit(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(bookingService.confirmDeposit(id, requireAuthenticatedUser(authentication)));
    }

    /** Owner: no money arrived, release the hold. */
    @PostMapping("/{id}/deposit/reject")
    public ResponseEntity<BookingResponse> rejectDeposit(Authentication authentication, @PathVariable Long id,
                                                         @RequestBody(required = false) java.util.Map<String, String> body) {
        return ResponseEntity.ok(bookingService.rejectDeposit(id, requireAuthenticatedUser(authentication), body == null ? null : body.get("note")));
    }

    /** Owner: the money of a cancelled booking has been returned to the customer. */
    @PostMapping("/{id}/refunded")
    public ResponseEntity<BookingResponse> markRefunded(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(bookingService.markRefunded(id, requireAuthenticatedUser(authentication)));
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
