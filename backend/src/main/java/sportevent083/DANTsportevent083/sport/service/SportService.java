package sportevent083.DANTsportevent083.sport.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.sport.dto.SportRequest;
import sportevent083.DANTsportevent083.sport.dto.SportResponse;
import sportevent083.DANTsportevent083.sport.entity.Sport;
import sportevent083.DANTsportevent083.sport.repository.SportRepository;

import sportevent083.DANTsportevent083.sport.SportKeys;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

// CN: Nghiệp vụ danh mục môn thể thao
@Service
public class SportService {

    private final SportRepository sportRepository;

    public SportService(SportRepository sportRepository) {
        this.sportRepository = sportRepository;
    }

    public List<SportResponse> getAllSports() {
        return sportRepository.findAll().stream()
                .sorted(Comparator.comparing((Sport s) -> s.getSortOrder() == null ? Integer.MAX_VALUE : s.getSortOrder())
                        .thenComparing(Sport::getName, String.CASE_INSENSITIVE_ORDER))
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
        sport.setSlug(SportKeys.of(sport.getName()));
        sport.setSortOrder((int) sportRepository.count() + 1);

        Sport saved = sportRepository.save(sport);
        return SportResponse.from(saved);
    }

    @Transactional
    public SportResponse updateSport(Long id, SportRequest request) {
        Sport sport = sportRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy môn thể thao với ID: " + id));
        String newName = request.name().trim();
        if (!sport.getName().equalsIgnoreCase(newName) && sportRepository.existsByNameIgnoreCase(newName)) {
            throw new IllegalArgumentException("Môn thể thao này đã tồn tại.");
        }
        sport.setName(newName);
        sport.setSlug(SportKeys.of(newName));
        sport.setDescription(request.description() != null ? request.description().trim() : null);
        return SportResponse.from(sportRepository.save(sport));
    }

    @Transactional
    public void deleteSport(Long id) {
        if (!sportRepository.existsById(id)) {
            throw new IllegalArgumentException("Không tìm thấy môn thể thao với ID: " + id);
        }
        sportRepository.deleteById(id);
    }
}
