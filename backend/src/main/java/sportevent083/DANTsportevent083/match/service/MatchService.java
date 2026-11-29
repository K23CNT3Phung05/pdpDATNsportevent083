package sportevent083.DANTsportevent083.match.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.match.dto.MatchCreateRequest;
import sportevent083.DANTsportevent083.match.dto.MatchResponse;
import sportevent083.DANTsportevent083.match.entity.MatchEntity;
import sportevent083.DANTsportevent083.match.repository.MatchRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class MatchService {

    private final MatchRepository matchRepository;

    public MatchService(MatchRepository matchRepository) {
        this.matchRepository = matchRepository;
    }

    public List<MatchResponse> getAllMatches() {
        return matchRepository.findAll().stream()
                .map(MatchResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public MatchResponse createMatch(MatchCreateRequest request) {
        if (request.team1Id().equals(request.team2Id())) {
            throw new IllegalArgumentException("Đội thi đấu thứ nhất và thứ hai không được trùng nhau.");
        }

        MatchEntity match = new MatchEntity();
        match.setTeam1Id(request.team1Id());
        match.setTeam2Id(request.team2Id());
        match.setMatchTime(request.matchTime());
        match.setLocation(request.location() != null ? request.location().trim() : "Sân mặc định");
        match.setStatus("SCHEDULED");

        MatchEntity saved = matchRepository.save(match);
        return MatchResponse.from(saved);
    }
}