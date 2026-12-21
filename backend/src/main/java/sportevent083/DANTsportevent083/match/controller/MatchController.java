package sportevent083.DANTsportevent083.match.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.match.dto.MatchCreateRequest;
import sportevent083.DANTsportevent083.match.dto.MatchResponse;
import sportevent083.DANTsportevent083.match.dto.MatchResultRequest;
import sportevent083.DANTsportevent083.match.service.MatchService;

import java.util.List;

// CN: API lịch thi đấu và kết quả trận của giải
@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchService matchService;

    public MatchController(MatchService matchService) {
        this.matchService = matchService;
    }

    // CN: Tran dau - danh sach
    @GetMapping
    public ResponseEntity<List<MatchResponse>> getAllMatches() {
        return ResponseEntity.ok(matchService.getAllMatches());
    }

    // CN: Tran dau - lich thi dau cua mot giai
    @GetMapping("/tournament/{tournamentId}")
    public ResponseEntity<List<MatchResponse>> getMatchesByTournament(@PathVariable Long tournamentId) {
        return ResponseEntity.ok(matchService.getMatchesByTournament(tournamentId));
    }

    // CN: Ban to chuc tao tran dau
    @PostMapping
    public ResponseEntity<MatchResponse> createMatch(Authentication authentication, @Valid @RequestBody MatchCreateRequest request) {
        MatchResponse response = matchService.createMatch(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Ban to chuc nhap ty so
    @PutMapping("/{id}/result")
    public ResponseEntity<MatchResponse> updateMatchResult(
            @PathVariable Long id,
            Authentication authentication,
            @Valid @RequestBody MatchResultRequest request) {
        return ResponseEntity.ok(matchService.updateMatchResult(id, request, authentication.getName()));
    }

    // CN: Ban to chuc xoa tran
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMatch(@PathVariable Long id, Authentication authentication) {
        matchService.deleteMatch(id, authentication.getName());
        return ResponseEntity.noContent().build();
    }

    /** Body: { firstKickoff: "2026-12-20T08:00", perDay: 4, minutesApart: 90, location: "..." } — all optional. */
    // CN: Ban to chuc tu dong xep lich thi dau
    @PostMapping("/tournament/{tournamentId}/generate")
    public ResponseEntity<List<MatchResponse>> generate(@PathVariable Long tournamentId, Authentication authentication,
                                                        @RequestBody(required = false) java.util.Map<String, Object> body) {
        java.util.Map<String, Object> b = body == null ? java.util.Map.of() : body;
        Object kick = b.get("firstKickoff");
        java.time.LocalDateTime first = kick == null || kick.toString().isBlank() ? null : java.time.LocalDateTime.parse(kick.toString());
        int perDay = b.get("perDay") == null ? 4 : Integer.parseInt(b.get("perDay").toString());
        int gap = b.get("minutesApart") == null ? 90 : Integer.parseInt(b.get("minutesApart").toString());
        Object loc = b.get("location");
        return ResponseEntity.status(HttpStatus.CREATED).body(
                matchService.generateRoundRobin(tournamentId, authentication.getName(), first, perDay, gap, loc == null ? null : loc.toString()));
    }
}
