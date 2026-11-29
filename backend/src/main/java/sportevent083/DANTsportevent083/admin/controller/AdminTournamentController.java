package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminTournamentService;

@RestController
@RequestMapping("/api/admin/tournaments")
@CrossOrigin(origins = "http://localhost:8080")
public class AdminTournamentController {

    private final AdminTournamentService tournamentService;

    public AdminTournamentController(AdminTournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingTournaments() {
        return ResponseEntity.ok(tournamentService.getPendingTournaments());
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<String> updateTournamentStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        // Xử lý cập nhật trạng thái kèm lý do (nếu bị từ chối)
        tournamentService.updateTournamentStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái giải đấu thành công!");
    }
}