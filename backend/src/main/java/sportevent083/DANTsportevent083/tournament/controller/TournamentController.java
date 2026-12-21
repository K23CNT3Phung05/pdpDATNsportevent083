package sportevent083.DANTsportevent083.tournament.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.tournament.dto.*;
import sportevent083.DANTsportevent083.tournament.service.TournamentService;

import java.util.List;

// CN: API giải đấu: xem, ban tổ chức tạo/sửa, đội đăng ký, duyệt, lệ phí
@RestController
@RequestMapping("/api/tournaments")
public class TournamentController {

    private final TournamentService tournamentService;

    public TournamentController(TournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    // CN: Giai dau - danh sach
    @GetMapping
    public ResponseEntity<List<TournamentResponse>> getApprovedTournaments() {
        return ResponseEntity.ok(tournamentService.getApprovedTournaments());
    }

    // CN: Giai dau - chi tiet
    @GetMapping("/{id}")
    public ResponseEntity<TournamentResponse> getTournamentById(@PathVariable Long id) {
        return ResponseEntity.ok(tournamentService.getTournamentById(id));
    }

    // CN: Ban to chuc tao giai
    @PostMapping
    public ResponseEntity<TournamentResponse> createTournament(
            Authentication authentication,
            @Valid @RequestBody TournamentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        TournamentResponse response = tournamentService.createTournament(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Ban to chuc sua giai
    @PutMapping("/{id}")
    public ResponseEntity<TournamentResponse> updateTournament(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody TournamentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.updateTournament(id, email, request));
    }

    public record AwardsRequest(String champion, String runnerUp, String thirdPlace, String topScorer,
                                String bestPlayer, String note, Boolean complete) { }

    // CN: Ban to chuc ghi tong ket, giai thuong
    @PutMapping("/{id}/awards")
    public ResponseEntity<TournamentResponse> saveAwards(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody AwardsRequest request) {
        String email = requireAuthenticatedUser(authentication);
        var awards = new TournamentResponse.Awards(request.champion(), request.runnerUp(), request.thirdPlace(),
                request.topScorer(), request.bestPlayer(), request.note());
        return ResponseEntity.ok(tournamentService.saveAwards(id, email, awards, !Boolean.FALSE.equals(request.complete())));
    }

    // CN: Ban to chuc - giai cua toi
    @GetMapping("/my-tournaments")
    public ResponseEntity<List<TournamentResponse>> getMyTournaments(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.getMyTournaments(email));
    }

    // CN: Dang ky giai dau (khach dang ky doi)
    @PostMapping("/register")
    public ResponseEntity<TournamentRegistrationResponse> registerTeam(
            Authentication authentication,
            @Valid @RequestBody TournamentRegistrationRequest request) {
        String email = requireAuthenticatedUser(authentication);
        TournamentRegistrationResponse response = tournamentService.registerTeam(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Giai da dang ky cua toi
    @GetMapping("/my-registrations")
    public ResponseEntity<List<TournamentRegistrationResponse>> getMyRegistrations(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.getMyRegistrations(email));
    }

    // CN: Ban to chuc - danh sach doi dang ky
    @GetMapping("/{id}/registrations")
    public ResponseEntity<List<TournamentRegistrationResponse>> getRegistrationsByTournament(
            Authentication authentication,
            @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.getRegistrationsByTournament(id, email));
    }

    @RequestMapping(value = "/registrations/{regId}/status", method = {RequestMethod.PUT, RequestMethod.PATCH})
    public ResponseEntity<TournamentRegistrationResponse> updateRegistrationStatus(
            Authentication authentication,
            @PathVariable Long regId,
            @RequestBody RegistrationStatusRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.updateRegistrationStatus(regId, email, request.status(), request.reason()));
    }

    /** The team withdraws its own registration before the list is locked. */
    // CN: Huy dang ky giai
    @DeleteMapping("/registrations/{regId}")
    public ResponseEntity<Void> withdrawRegistration(Authentication authentication, @PathVariable Long regId) {
        tournamentService.withdrawRegistration(regId, requireAuthenticatedUser(authentication));
        return ResponseEntity.noContent().build();
    }

    // CN: Ban to chuc danh dau doi da dong le phi
    @PatchMapping("/registrations/{regId}/payment-status")
    public ResponseEntity<TournamentRegistrationResponse> updateRegistrationPaymentStatus(
            Authentication authentication,
            @PathVariable Long regId,
            @Valid @RequestBody RegistrationPaymentUpdateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(tournamentService.updateRegistrationPaymentStatus(regId, email, request.paymentStatus()));
    }

    // CN: Giai dau - bang xep hang
    @GetMapping("/{id}/standings")
    public ResponseEntity<List<StandingRowDTO>> getStandings(@PathVariable Long id) {
        return ResponseEntity.ok(tournamentService.getStandings(id));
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
