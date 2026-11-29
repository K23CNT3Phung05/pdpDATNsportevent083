package sportevent083.DANTsportevent083.sport.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.sport.dto.SportRequest;
import sportevent083.DANTsportevent083.sport.dto.SportResponse;
import sportevent083.DANTsportevent083.sport.entity.Sport;
import sportevent083.DANTsportevent083.sport.repository.SportRepository;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class SportService {

    private final SportRepository sportRepository;

    public SportService(SportRepository sportRepository) {
        this.sportRepository = sportRepository;
    }

    public List<SportResponse> getAllSports() {
        return sportRepository.findAll().stream()
                .map(SportResponse::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public SportResponse createSport(SportRequest request) {
        if (sportRepository.existsByNameIgnoreCase(request.name().trim())) {
            throw new IllegalArgumentException("Môn thể thao này đã tồn tại.");
        }

        Sport sport = new Sport();
        sport.setName(request.name().trim());
        sport.setDescription(request.description() != null ? request.description().trim() : null);

        Sport saved = sportRepository.save(sport);
        return SportResponse.from(saved);
    }
}