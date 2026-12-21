package sportevent083.DANTsportevent083.team.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.team.dto.TeamCreateRequest;
import sportevent083.DANTsportevent083.team.dto.TeamResponse;
import sportevent083.DANTsportevent083.team.service.TeamService;

import java.util.List;
import java.util.Map;

// CN: API đội của khách: tạo, sửa, xóa đội và thành viên
@RestController
@RequestMapping("/api/teams")
public class TeamController {

    private final TeamService teamService;

    public TeamController(TeamService teamService) {
        this.teamService = teamService;
    }

    // CN: Doi - danh sach
    @GetMapping
    public ResponseEntity<List<TeamResponse>> getAllTeams() {
        return ResponseEntity.ok(teamService.getAllTeams());
    }

    // CN: Doi - doi cua toi
    @GetMapping("/my-teams")
    public ResponseEntity<List<TeamResponse>> getMyTeams(Authentication authentication) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(teamService.getMyTeams(email));
    }

    // CN: Doi - tao doi
    @PostMapping
    public ResponseEntity<TeamResponse> createTeam(
            Authentication authentication,
            @Valid @RequestBody TeamCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        TeamResponse response = teamService.createTeam(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // CN: Doi - sua doi
    @PutMapping("/{id}")
    public ResponseEntity<TeamResponse> updateTeam(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody TeamCreateRequest request) {
        String email = requireAuthenticatedUser(authentication);
        return ResponseEntity.ok(teamService.updateTeam(id, email, request));
    }

    // CN: Doi - xoa doi
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteTeam(
            Authentication authentication,
            @PathVariable Long id) {
        String email = requireAuthenticatedUser(authentication);
        teamService.deleteTeam(id, email);
        return ResponseEntity.ok(Map.of("message", "Đã xóa đội thành công."));
    }

    private String requireAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null
                || authentication.getName().isBlank()
                || "anonymousUser".equals(authentication.getName())) {
            throw new AuthenticationCredentialsNotFoundException("Bạn cần đăng nhập để thực hiện chức năng này.");
        }
        return authentication.getName().trim();
    }
}
