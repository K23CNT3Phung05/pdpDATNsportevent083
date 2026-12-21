package sportevent083.DANTsportevent083.match.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.match.dto.MatchCreateRequest;
import sportevent083.DANTsportevent083.match.dto.MatchResponse;
import sportevent083.DANTsportevent083.match.dto.MatchResultRequest;
import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import sportevent083.DANTsportevent083.match.repository.MatchRepository;
import sportevent083.DANTsportevent083.tournament.entity.Tournament;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.team.entity.Team;
import sportevent083.DANTsportevent083.team.repository.TeamRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.List;
import java.util.stream.Collectors;

// CN: Nghiệp vụ xếp lịch thi đấu, nhập kết quả, tính bảng xếp hạng
@Service
public class MatchService {

    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final TournamentRepository tournamentRepository;
    private final UserRepository userRepository;
    private final sportevent083.DANTsportevent083.tournament.repository.TournamentRegistrationRepository registrationRepository;

    public MatchService(MatchRepository matchRepository, TeamRepository teamRepository,
                        TournamentRepository tournamentRepository, UserRepository userRepository,
                        sportevent083.DANTsportevent083.tournament.repository.TournamentRegistrationRepository registrationRepository) {
        this.registrationRepository = registrationRepository;
        this.matchRepository = matchRepository;
        this.teamRepository = teamRepository;
        this.tournamentRepository = tournamentRepository;
        this.userRepository = userRepository;
    }

    public List<MatchResponse> getAllMatches() {
        return matchRepository.findAll().stream()
                .filter(match -> isPublicTournament(match.getTournamentId()))
                .map(MatchResponse::from)
                .collect(Collectors.toList());
    }

    public List<MatchResponse> getMatchesByTournament(Long tournamentId) {
        if (!isPublicTournament(tournamentId)) {
            return List.of();
        }
        return matchRepository.findByTournamentIdOrderByMatchTimeAsc(tournamentId).stream()
                .map(MatchResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public MatchResponse createMatch(MatchCreateRequest request, String actorEmail) {
        Tournament tournament = requireTournamentManager(request.tournamentId(), actorEmail);
        if (tournament.getStatus() == TournamentStatus.CANCELLED || tournament.getStatus() == TournamentStatus.COMPLETED) {
            throw new IllegalStateException("Không thể thêm lịch cho giải đã kết thúc hoặc bị hủy.");
        }
        if (request.team1Id() != null && request.team1Id().equals(request.team2Id())) {
            throw new IllegalArgumentException("Đội thi đấu thứ nhất và thứ hai không được trùng nhau.");
        }

        String team1Name = request.team1Name();
        String team2Name = request.team2Name();

        if ((team1Name == null || team1Name.isBlank()) && request.team1Id() != null) {
            team1Name = teamRepository.findById(request.team1Id()).map(Team::getName).orElse("Đội 1 #" + request.team1Id());
        }
        if ((team2Name == null || team2Name.isBlank()) && request.team2Id() != null) {
            team2Name = teamRepository.findById(request.team2Id()).map(Team::getName).orElse("Đội 2 #" + request.team2Id());
        }

        if (team1Name == null || team1Name.isBlank() || team2Name == null || team2Name.isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn hoặc nhập tên hai đội thi đấu.");
        }

        if (team1Name.trim().equalsIgnoreCase(team2Name.trim())) {
            throw new IllegalArgumentException("Hai đội thi đấu không được trùng nhau.");
        }

        MatchEntity match = new MatchEntity();
        match.setTournamentId(request.tournamentId());
        match.setRoundName(request.roundName() != null && !request.roundName().isBlank()
                ? request.roundName().trim() : "Vòng bảng");
        match.setTeam1Id(request.team1Id());
        match.setTeam2Id(request.team2Id());
        match.setTeam1Name(team1Name.trim());
        match.setTeam2Name(team2Name.trim());
        match.setMatchTime(request.matchTime());
        match.setLocation(request.location() != null && !request.location().isBlank()
                ? request.location().trim() : "Sân mặc định");
        match.setStatus("SCHEDULED");

        MatchEntity saved = matchRepository.save(match);
        return MatchResponse.from(saved);
    }

    @Transactional
    public MatchResponse updateMatchResult(Long matchId, MatchResultRequest request, String actorEmail) {
        MatchEntity match = matchRepository.findById(matchId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy trận đấu với ID: " + matchId));
        requireTournamentManager(match.getTournamentId(), actorEmail);

        match.setTeam1Score(request.team1Score());
        match.setTeam2Score(request.team2Score());
        String status = request.status() == null || request.status().isBlank()
                ? "COMPLETED" : request.status().trim().toUpperCase();
        if (!List.of("COMPLETED", "SCHEDULED").contains(status)) {
            throw new IllegalArgumentException("Trạng thái trận đấu không hợp lệ.");
        }
        match.setStatus(status);

        return MatchResponse.from(matchRepository.save(match));
    }

    @Transactional
    public void deleteMatch(Long matchId, String actorEmail) {
        MatchEntity match = matchRepository.findById(matchId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy trận đấu với ID: " + matchId));
        requireTournamentManager(match.getTournamentId(), actorEmail);
        matchRepository.delete(match);
    }

    /**
     * Round-robin fixtures for every approved team that has no match yet against each opponent.
     * Matches are spread from {@code firstKickoff}, {@code perDay} per day, {@code minutesApart} apart.
     */
    @Transactional
    public List<MatchResponse> generateRoundRobin(Long tournamentId, String actorEmail, java.time.LocalDateTime firstKickoff,
                                                  int perDay, int minutesApart, String location) {
        Tournament tournament = requireTournamentManager(tournamentId, actorEmail);
        if (tournament.getStatus() == TournamentStatus.CANCELLED || tournament.getStatus() == TournamentStatus.COMPLETED) {
            throw new IllegalStateException("Không thể xếp lịch cho giải đã kết thúc hoặc bị hủy.");
        }
        List<String> teams = registrationRepository.findByTournamentIdOrderByCreatedAtDesc(tournamentId).stream()
                .filter(r -> "APPROVED".equalsIgnoreCase(r.getStatus()))
                .map(r -> r.getTeamName().trim())
                .distinct()
                .sorted()
                .collect(Collectors.toCollection(java.util.ArrayList::new));
        if (teams.size() < 2) {
            throw new IllegalStateException("Cần ít nhất 2 đội đã duyệt để xếp lịch.");
        }
        java.util.Set<String> existing = matchRepository.findByTournamentIdOrderByMatchTimeAsc(tournamentId).stream()
                .map(m -> pairKey(m.getTeam1Name(), m.getTeam2Name()))
                .collect(Collectors.toSet());

        // Circle method: each round every team plays at most once.
        if (teams.size() % 2 == 1) teams.add(null);
        int n = teams.size();
        int safePerDay = Math.max(1, Math.min(perDay, 12));
        int gap = Math.max(30, Math.min(minutesApart, 360));
        java.time.LocalDateTime start = firstKickoff != null ? firstKickoff
                : tournament.getStartDate().atTime(8, 0);
        String where = location != null && !location.isBlank() ? location.trim()
                : (tournament.getLocation() != null ? tournament.getLocation() : "Sân mặc định");

        List<MatchEntity> created = new java.util.ArrayList<>();
        int slot = 0;
        for (int round = 0; round < n - 1; round++) {
            for (int i = 0; i < n / 2; i++) {
                String a = teams.get(i);
                String b = teams.get(n - 1 - i);
                if (a == null || b == null || existing.contains(pairKey(a, b))) continue;
                MatchEntity m = new MatchEntity();
                m.setTournamentId(tournamentId);
                m.setRoundName("Vòng " + (round + 1));
                m.setTeam1Name(round % 2 == 0 ? a : b);
                m.setTeam2Name(round % 2 == 0 ? b : a);
                m.setMatchTime(start.plusDays(slot / safePerDay).plusMinutes((long) (slot % safePerDay) * gap));
                m.setLocation(where);
                m.setStatus("SCHEDULED");
                created.add(m);
                existing.add(pairKey(a, b));
                slot++;
            }
            teams.add(1, teams.remove(n - 1));
        }
        if (created.isEmpty()) {
            throw new IllegalStateException("Các đội đã có đủ lịch gặp nhau, không cần xếp thêm.");
        }
        return matchRepository.saveAll(created).stream().map(MatchResponse::from).toList();
    }

    private static String pairKey(String a, String b) {
        String x = a == null ? "" : a.trim().toLowerCase();
        String y = b == null ? "" : b.trim().toLowerCase();
        return x.compareTo(y) < 0 ? x + "|" + y : y + "|" + x;
    }

    private Tournament requireTournamentManager(Long tournamentId, String actorEmail) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
        Tournament tournament = tournamentRepository.findById(tournamentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giải đấu."));
        if (actor.getRole() != UserRole.ADMIN && !tournament.getOrganizerId().equals(actor.getId())) {
            throw new SecurityException("Bạn không có quyền quản lý lịch thi đấu của giải này.");
        }
        return tournament;
    }

    private boolean isPublicTournament(Long tournamentId) {
        return tournamentRepository.findById(tournamentId)
                .map(tournament -> List.of(TournamentStatus.APPROVED, TournamentStatus.OPEN,
                                TournamentStatus.UPCOMING, TournamentStatus.ONGOING, TournamentStatus.COMPLETED)
                        .contains(tournament.getStatus()))
                .orElse(false);
    }
}
