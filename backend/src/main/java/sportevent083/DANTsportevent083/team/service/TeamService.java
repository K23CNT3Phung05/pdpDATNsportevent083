package sportevent083.DANTsportevent083.team.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.team.dto.TeamCreateRequest;
import sportevent083.DANTsportevent083.team.dto.TeamResponse;
import sportevent083.DANTsportevent083.team.entity.Team;
import sportevent083.DANTsportevent083.team.repository.TeamRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserRole;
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

    public List<TeamResponse> getMyTeams(String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        return teamRepository.findByCaptainId(user.getId()).stream()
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
        team.setSport(request.sport() != null && !request.sport().isBlank() ? request.sport().trim() : "Bóng đá");
        team.setCaptainName(request.captainName() != null && !request.captainName().isBlank()
                ? request.captainName().trim() : user.getFullName());
        team.setPhone(request.phone() != null && !request.phone().isBlank()
                ? request.phone().trim() : user.getPhone());
        team.setMemberCount(request.memberCount() != null ? request.memberCount() : 1);
        team.setCaptainId(user.getId());

        Team saved = teamRepository.save(team);
        return TeamResponse.from(saved);
    }

    @Transactional
    public TeamResponse updateTeam(Long teamId, String userEmail, TeamCreateRequest request) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đội với ID: " + teamId));

        if (!team.getCaptainId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền chỉnh sửa đội này.");
        }

        team.setName(request.name().trim());
        team.setDescription(request.description() != null ? request.description().trim() : null);
        if (request.sport() != null && !request.sport().isBlank()) team.setSport(request.sport().trim());
        if (request.captainName() != null && !request.captainName().isBlank()) team.setCaptainName(request.captainName().trim());
        if (request.phone() != null && !request.phone().isBlank()) team.setPhone(request.phone().trim());
        if (request.memberCount() != null) team.setMemberCount(request.memberCount());

        return TeamResponse.from(teamRepository.save(team));
    }

    @Transactional
    public void deleteTeam(Long teamId, String userEmail) {
        User user = userRepository.findByEmailIgnoreCase(userEmail.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng."));
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đội với ID: " + teamId));

        if (!team.getCaptainId().equals(user.getId()) && user.getRole() != UserRole.ADMIN) {
            throw new SecurityException("Bạn không có quyền xóa đội này.");
        }
        teamRepository.delete(team);
    }
}
