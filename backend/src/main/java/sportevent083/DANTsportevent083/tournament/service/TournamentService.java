package sportevent083.DANTsportevent083.tournament.service;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.tournament.dto.TournamentCreateRequest;
import sportevent083.DANTsportevent083.tournament.dto.TournamentResponse;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class TournamentService {

    private final TournamentRepository tournamentRepository;
    private final UserRepository userRepository;

    public TournamentService(TournamentRepository tournamentRepository, UserRepository userRepository) {
        this.tournamentRepository = tournamentRepository;
        this.userRepository = userRepository;
    }

    // 1. Lấy danh sách giải đấu đã được duyệt (APPROVED) để người dùng xem và đăng ký
    public List<TournamentResponse> getApprovedTournaments() {
        return tournamentRepository.findByStatus(TournamentStatus.APPROVED)
                .stream()
                .map(TournamentResponse::from)
                .collect(Collectors.toList());
    }

    // 2. Xem chi tiết giải đấu theo ID
    public TournamentResponse getTournamentById(Long id) {
        Tournament tournament = tournamentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu với ID: " + id));
        return TournamentResponse.from(tournament);
    }

    // 3. Nhà tổ chức (Organizer) tạo giải đấu mới (Trạng thái mặc định: PENDING chờ Admin duyệt)
    @Transactional
    public TournamentResponse createTournament(String organizerEmail, TournamentCreateRequest request) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản nhà tổ chức."));

        if (request.endDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Ngày kết thúc giải đấu phải sau hoặc trùng với ngày bắt đầu.");
        }

        Tournament tournament = new Tournament();
        tournament.setName(request.name().trim());
        tournament.setDescription(request.description() != null ? request.description().trim() : null);
        tournament.setOrganizerId(organizer.getId());
        tournament.setStartDate(request.startDate());
        tournament.setEndDate(request.endDate());
        tournament.setMaxTeams(request.maxTeams());
        tournament.setStatus(TournamentStatus.PENDING);

        Tournament savedTournament = tournamentRepository.save(tournament);
        return TournamentResponse.from(savedTournament);
    }

    // 4. Lấy danh sách giải đấu do nhà tổ chức hiện tại quản lý
    public List<TournamentResponse> getMyTournaments(String organizerEmail) {
        User organizer = userRepository.findByEmailIgnoreCase(organizerEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));

        return tournamentRepository.findByOrganizerId(organizer.getId())
                .stream()
                .map(TournamentResponse::from)
                .collect(Collectors.toList());
    }
}