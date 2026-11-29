package sportevent083.DANTsportevent083.team.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.team.dto.TeamCreateRequest;
import sportevent083.DANTsportevent083.team.dto.TeamResponse;
import sportevent083.DANTsportevent083.team.entity.Team;
import sportevent083.DANTsportevent083.team.repository.TeamRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class TeamService {

    private final TeamRepository teamRepository;
    private final UserRepository userRepository;

    public TeamService(TeamRepository teamRepository, UserRepository userRepository) {
        this.teamRepository = teamRepository;
        this.userRepository = userRepository;
    }

    public List<TeamResponse> getAllTeams() {
        return teamRepository.findAll().stream()
                .map(TeamResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public TeamResponse createTeam(String userEmail, TeamCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));

        Team team = new Team();
        team.setName(request.name().trim());
        team.setDescription(request.description() != null ? request.description().trim() : null);
        team.setCaptainId(user.getId());

        Team saved = teamRepository.save(team);
        return TeamResponse.from(saved);
    }
}