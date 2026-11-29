package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class AdminTournamentService {

    public List<Object> getPendingTournaments() {
        // Sau khi hoàn thành package tournament, thay bằng tournamentRepository.findByStatus("PENDING")
        return List.of();
    }

    public void updateTournamentStatus(Long tournamentId, String status, String reason) {
        // Xử lý logic cập nhật trạng thái giải đấu
    }
}