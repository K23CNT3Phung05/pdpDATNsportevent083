package sportevent083.DANTsportevent083.booking.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.service.BookingService;

import java.time.LocalDate;
import java.util.List;

/** Court owner books a free slot for a customer who phoned or came to the counter. */
@RestController
@RequestMapping("/api/owner/walk-in-bookings")
public class OwnerWalkInController {
    private final BookingService bookingService;

    public OwnerWalkInController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    // CN: Chu san dat ho khach goi dien/vang lai
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(Authentication auth, @RequestBody BookingService.WalkInRequest request) {
        return bookingService.createWalkIn(auth.getName(), request);
    }

    /** Same customer, several slots of the day (e.g. two hours back to back) in one go. */
    public record BatchRequest(Long venueId, LocalDate bookingDate, List<String> timeSlots, Integer courtNo,
                               String customerName, String customerPhone, String note, Boolean paid) { }

    // CN: Chu san dat ho nhieu khung gio mot lan
    @PostMapping("/batch")
    @ResponseStatus(HttpStatus.CREATED)
    public List<BookingResponse> createMany(Authentication auth, @RequestBody BatchRequest r) {
        return bookingService.createWalkIns(auth.getName(), new BookingService.WalkInRequest(r.venueId(), r.bookingDate(), null,
                r.courtNo(), r.customerName(), r.customerPhone(), r.note(), r.paid()), r.timeSlots());
    }
}
