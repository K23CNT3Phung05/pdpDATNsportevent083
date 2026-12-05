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

@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchService matchService;

    public MatchController(MatchService matchService) {
        this.matchService = matchService;
    }

    @GetMapping
    public ResponseEntity<List<MatchResponse>> getAllMatches() {
        return ResponseEntity.ok(matchService.getAllMatches());
    }

    @GetMapping("/tournament/{tournamentId}")
    public ResponseEntity<List<MatchResponse>> getMatchesByTournament(@PathVariable Long tournamentId) {
        return ResponseEntity.ok(matchService.getMatchesByTournament(tournamentId));
    }

    @PostMapping
    public ResponseEntity<MatchResponse> createMatch(Authentication authentication, @Valid @RequestBody MatchCreateRequest request) {
        MatchResponse response = matchService.createMatch(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}/result")
    public ResponseEntity<MatchResponse> updateMatchResult(
            @PathVariable Long id,
            Authentication authentication,
            @Valid @RequestBody MatchResultRequest request) {
        return ResponseEntity.ok(matchService.updateMatchResult(id, request, authentication.getName()));
    }
}
