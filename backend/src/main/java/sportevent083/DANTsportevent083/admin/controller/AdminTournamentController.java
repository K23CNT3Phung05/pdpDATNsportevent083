package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.admin.dto.ApprovalRequestDTO;
import sportevent083.DANTsportevent083.admin.service.AdminTournamentService;
import sportevent083.DANTsportevent083.tournament.dto.TournamentResponse;

import java.util.List;

// CN: API admin kiểm duyệt giải đấu: xem danh sách, đổi trạng thái giải
@RestController
@RequestMapping("/api/admin/tournaments")
public class AdminTournamentController {

    private final AdminTournamentService tournamentService;

    public AdminTournamentController(AdminTournamentService tournamentService) {
        this.tournamentService = tournamentService;
    }

    // CN: Admin - danh sach giai dau
    @GetMapping
    public ResponseEntity<List<TournamentResponse>> getAllTournaments() {
        return ResponseEntity.ok(tournamentService.getAllTournaments());
    }

    // CN: Admin - doi trang thai giai dau
    @PutMapping("/{id}/status")
    public ResponseEntity<String> updateTournamentStatus(@PathVariable Long id, @RequestBody ApprovalRequestDTO request) {
        tournamentService.updateTournamentStatus(id, request.getStatus(), request.getReason());
        return ResponseEntity.ok("Cập nhật trạng thái giải đấu thành công!");
    }
}
