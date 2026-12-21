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

// CN: Nghiệp vụ quản lý đội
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
        String captain = sportevent083.DANTsportevent083.common.service.InputRules.personName(request.captainName(), "Tên đội trưởng");
        String teamPhone = sportevent083.DANTsportevent083.common.service.InputRules.phone(request.phone(), "Số điện thoại đội");
        team.setCaptainName(captain != null ? captain : user.getFullName());
        team.setPhone(teamPhone != null ? teamPhone : user.getPhone());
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
        if (request.captainName() != null && !request.captainName().isBlank()) team.setCaptainName(sportevent083.DANTsportevent083.common.service.InputRules.personName(request.captainName(), "Tên đội trưởng"));
        if (request.phone() != null && !request.phone().isBlank()) team.setPhone(sportevent083.DANTsportevent083.common.service.InputRules.phone(request.phone(), "Số điện thoại đội"));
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
