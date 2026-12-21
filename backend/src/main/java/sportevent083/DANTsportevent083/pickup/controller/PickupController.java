package sportevent083.DANTsportevent083.pickup.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.pickup.service.PickupService;
import sportevent083.DANTsportevent083.pickup.service.PickupService.GameView;

import java.util.List;
import java.util.Map;

/** Pickup games ("ghép kèo"): browsing is public, everything else needs a signed-in player. */
@RestController
@RequestMapping("/api/pickups")
public class PickupController {

    private final PickupService pickups;

    public PickupController(PickupService pickups) {
        this.pickups = pickups;
    }

    // CN: Ghep keo - danh sach keo dang mo
    @GetMapping
    public List<GameView> list(Authentication auth,
                               @RequestParam(required = false) String sport,
                               @RequestParam(required = false) String province,
                               @RequestParam(required = false) Double lat,
                               @RequestParam(required = false) Double lng,
                               @RequestParam(defaultValue = "false") boolean openOnly,
                               @RequestParam(required = false) Long venueId,
                               @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate date) {
        return pickups.list(viewer(auth), sport, province, lat, lng, openOnly, venueId, date);
    }

    /** Host edits the game (players needed, level, price, note; day/time/place while no court is booked). */
    // CN: Ghep keo - sua keo
    @PutMapping("/{id:\\d+}")
    public GameView update(Authentication auth, @PathVariable Long id, @RequestBody PickupService.UpdateRequest request) {
        return pickups.update(require(auth), id, request);
    }

    /** Body: {"bookingId": 123} — the host's booking that becomes the game's court ("chốt sân"). */
    // CN: Ghep keo - gan keo vao lich dat san
    @PostMapping("/{id}/attach")
    public GameView attach(Authentication auth, @PathVariable Long id, @RequestBody Map<String, Long> body) {
        return pickups.attach(require(auth), id, body == null ? null : body.get("bookingId"));
    }

    // CN: Ghep keo - chi tiet keo
    @GetMapping("/{id:\\d+}")
    public GameView get(Authentication auth, @PathVariable Long id) {
        return pickups.get(viewer(auth), id);
    }

    // CN: Ghep keo - keo cua toi
    @GetMapping("/mine")
    public List<GameView> mine(Authentication auth) {
        return pickups.mine(require(auth));
    }

    // CN: Ghep keo - cac muc trinh do
    @GetMapping("/levels")
    public List<String> levels() {
        return PickupService.LEVELS;
    }

    // CN: Ghep keo - tao keo
    @PostMapping
    public ResponseEntity<GameView> create(Authentication auth, @RequestBody PickupService.CreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(pickups.create(require(auth), request));
    }

    // CN: Ghep keo - xin vao keo
    @PostMapping("/{id}/join")
    public GameView join(Authentication auth, @PathVariable Long id, @RequestBody(required = false) PickupService.JoinRequest request) {
        return pickups.join(require(auth), id, request);
    }

    // CN: Ghep keo - roi keo
    @PostMapping("/{id}/leave")
    public GameView leave(Authentication auth, @PathVariable Long id) {
        return pickups.leave(require(auth), id);
    }

    /** Body: {"accept": true|false}. */
    // CN: Ghep keo - chu keo duyet/tu choi thanh vien
    @PutMapping("/members/{memberId}")
    public GameView decide(Authentication auth, @PathVariable Long memberId, @RequestBody Map<String, Boolean> body) {
        return pickups.decide(require(auth), memberId, body != null && Boolean.TRUE.equals(body.get("accept")));
    }

    /** Body: {"status": "OPEN" | "CLOSED" | "CANCELLED"}. */
    // CN: Ghep keo - dong/huy keo
    @PutMapping("/{id}/status")
    public GameView status(Authentication auth, @PathVariable Long id, @RequestBody Map<String, String> body) {
        return pickups.setStatus(require(auth), id, body == null ? null : body.get("status"));
    }

    private static String viewer(Authentication auth) {
        return auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getName()) ? null : auth.getName();
    }

    private static String require(Authentication auth) {
        String email = viewer(auth);
        if (email == null || email.isBlank()) throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        return email.trim();
    }
}
