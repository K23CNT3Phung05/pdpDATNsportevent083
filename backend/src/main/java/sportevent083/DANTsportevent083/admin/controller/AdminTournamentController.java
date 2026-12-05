package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminTournamentService;
import sportevent083.DANTsportevent083.tournament.dto.TournamentResponse;

import java.util.List;

@RestController
@RequestMapping("/api/admin/tournaments")
public class AdminTournamentController {

    private final AdminTournamentService tournamentService;

    public AdminTournamentController(AdminTournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    @GetMapping
    public ResponseEntity<List<TournamentResponse>> getAllTournaments() {
        return ResponseEntity.ok(tournamentService.getAllTournaments());
    }

    @GetMapping("/pending")
    public ResponseEntity<List<TournamentResponse>> getPendingTournaments() {
        return ResponseEntity.ok(tournamentService.getPendingTournaments());
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<String> updateTournamentStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        tournamentService.updateTournamentStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái giải đấu thành công!");
    }
}
