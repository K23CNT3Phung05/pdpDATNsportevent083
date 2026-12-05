package sportevent083.DANTsportevent083.admin.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;
import sportevent083.DANTsportevent083.admin.repository.AdminLogRepository;
import sportevent083.DANTsportevent083.tournament.dto.TournamentResponse;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRegistrationRepository;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.notification.service.NotificationService;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminTournamentService {

    private final TournamentRepository tournamentRepository;
    private final TournamentRegistrationRepository registrationRepository;
    private final UserRepository userRepository;
    private final AdminLogRepository adminLogRepository;
    private final NotificationService notificationService;

    public AdminTournamentService(
            TournamentRepository tournamentRepository,
            TournamentRegistrationRepository registrationRepository,
            UserRepository userRepository,
            AdminLogRepository adminLogRepository,
            NotificationService notificationService) {
        this.tournamentRepository = tournamentRepository;
        this.registrationRepository = registrationRepository;
        this.userRepository = userRepository;
        this.adminLogRepository = adminLogRepository;
        this.notificationService = notificationService;
    }

    public List<TournamentResponse> getPendingTournaments() {
        return mapWithCreators(tournamentRepository.findByStatus(TournamentStatus.PENDING));
    }

    public List<TournamentResponse> getAllTournaments() {
        return mapWithCreators(tournamentRepository.findAll());
    }

    @Transactional
    public TournamentResponse updateTournamentStatus(Long tournamentId, String status, String reason) {
        Tournament tournament = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + tournamentId));

        String normalized = status != null ? status.trim().toUpperCase() : "";
        TournamentStatus targetStatus;
        if ("APPROVED".equals(normalized)) {
            targetStatus = TournamentStatus.OPEN; // Duyệt -> Mở cổng đăng ký ngay
        } else {
            try {
                targetStatus = TournamentStatus.valueOf(normalized);
            } catch (Exception e) {
                throw new IllegalArgumentException("Trạng thái giải đấu không hợp lệ: " + status);
            }
        }

        if (tournament.getStatus() == TournamentStatus.COMPLETED || tournament.getStatus() == TournamentStatus.CANCELLED) {
            throw new IllegalStateException("Giải đã kết thúc hoặc bị hủy, không thể đổi trạng thái.");
        }
        if (targetStatus == TournamentStatus.REJECTED && (reason == null || reason.isBlank())) {
            throw new IllegalArgumentException("Vui lòng nhập lý do từ chối giải đấu.");
        }

        tournament.setStatus(targetStatus);
        tournament.setRejectionReason(targetStatus == TournamentStatus.REJECTED || targetStatus == TournamentStatus.CANCELLED
                ? (reason != null ? reason.trim() : null)
                : null);

        Tournament saved = tournamentRepository.save(tournament);
        String message = targetStatus == TournamentStatus.OPEN ? "Giải " + tournament.getName() + " đã được duyệt và mở đăng ký." : targetStatus == TournamentStatus.REJECTED ? "Giải " + tournament.getName() + " chưa được duyệt: " + reason : "Giải " + tournament.getName() + " được cập nhật trạng thái " + targetStatus + ".";
        notificationService.notifyUser(tournament.getOrganizerId(), "Cập nhật giải đấu", message, "TOURNAMENT");

        adminLogRepository.save(new AdminLog(
                0L,
                "TOURNAMENT_" + targetStatus.name(),
                "Cập nhật giải đấu '" + tournament.getName() + "' (ID " + tournamentId + ") -> " + targetStatus
        ));

        return TournamentResponse.from(saved);
    }

    private List<TournamentResponse> mapWithCreators(List<Tournament> tournaments) {
        Map<Long, String> creators = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, User::getFullName, (a, b) -> a));

        return tournaments.stream()
                .map(t -> {
                    long count = registrationRepository.countByTournamentIdAndStatusNot(t.getId(), "REJECTED");
                    return TournamentResponse.from(t, creators.get(t.getOrganizerId()), count, List.of());
                })
                .toList();
    }
}
