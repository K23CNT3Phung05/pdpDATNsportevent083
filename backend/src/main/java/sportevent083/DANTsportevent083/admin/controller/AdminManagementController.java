package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.booking.dto.BookingResponse;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
public class AdminManagementController {

    private final AdminLogRepository adminLogRepository;
    private final BookingRepository bookingRepository;
    private final VenueRepository venueRepository;

    public AdminManagementController(
            AdminLogRepository adminLogRepository,
            BookingRepository bookingRepository,
            VenueRepository venueRepository) {
        this.adminLogRepository = adminLogRepository;
        this.bookingRepository = bookingRepository;
        this.venueRepository = venueRepository;
    }

    @GetMapping("/logs")
    public ResponseEntity<List<AdminLog>> getAdminLogs() {
        return ResponseEntity.ok(adminLogRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    @GetMapping("/bookings")
    public ResponseEntity<List<BookingResponse>> getAllBookings() {
        Map<Long, Venue> venueMap = venueRepository.findAll().stream()
                .collect(Collectors.toMap(Venue::getId, v -> v, (a, b) -> a));

        List<BookingResponse> bookings = bookingRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(b -> {
                    Venue v = venueMap.get(b.getVenueId());
                    return BookingResponse.from(b,
                            v != null ? v.getName() : "Sân #" + b.getVenueId(),
                            v != null ? v.getAddress() : null);
                })
                .toList();
        return ResponseEntity.ok(bookings);
    }
}
