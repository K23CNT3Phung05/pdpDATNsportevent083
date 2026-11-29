package sportevent083.DANTsportevent083.tournament.controller;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.tournament.dto.TournamentCreateRequest;
import sportevent083.DANTsportevent083.tournament.dto.TournamentResponse;
import sportevent083.DANTsportevent083.tournament.service.TournamentService;

import java.util.List;

@RestController
@RequestMapping("/api/tournaments")
@CrossOrigin(origins = "http://localhost:5173")
public class TournamentController {

    private final TournamentService tournamentService;

    public TournamentController(TournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    // 1. Lấy danh sách giải đấu đã được duyệt (Công khai)
    @GetMapping
    public ResponseEntity<List<TournamentResponse>> getApprovedTournaments() {
        return ResponseEntity.ok(tournamentService.getApprovedTournaments());
    }

    // 2. Xem chi tiết giải đấu theo ID
    @GetMapping("/{id}")
    public ResponseEntity<TournamentResponse> getTournamentById(@PathVariable Long id) {
        return ResponseEntity.ok(tournamentService.getTournamentById(id));
    }

    // 3. Nhà tổ chức tạo giải đấu mới (Yêu cầu đăng nhập)
    @PostMapping
    public ResponseEntity<TournamentResponse> createTournament(
            Authentication authentication,
            @Valid @RequestBody TournamentCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        TournamentResponse response = tournamentService.createTournament(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // 4. Lấy danh sách giải đấu do cá nhân đang đăng nhập tổ chức
    @GetMapping("/my-tournaments")
    public ResponseEntity<List<TournamentResponse>> getMyTournaments(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        List<TournamentResponse> tournaments = tournamentService.getMyTournaments(email);
        return ResponseEntity.ok(tournaments);
    }

    // Hàm tiện ích xác thực người dùng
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