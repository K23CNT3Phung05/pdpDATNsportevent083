package sportevent083.DANTsportevent083.venue.service;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.repository.UserRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueFavorite;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueFavoriteRepository;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.util.List;

// CN: Nghiệp vụ sân yêu thích
@Service
public class VenueFavoriteService {
    private final VenueFavoriteRepository favoriteRepository;
    private final UserRepository userRepository;
    private final VenueRepository venueRepository;

    public VenueFavoriteService(VenueFavoriteRepository favoriteRepository, UserRepository userRepository,
                               VenueRepository venueRepository) {
        this.favoriteRepository = favoriteRepository;
        this.userRepository = userRepository;
        this.venueRepository = venueRepository;
    }

    public List<Long> getMyFavorites(String email) {
        User user = findUser(email);
        return favoriteRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(VenueFavorite::getVenueId).toList();
    }

    @Transactional
    public void addFavorite(String email, Long venueId) {
        User user = findUser(email);
        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy sân."));
        if (venue.getStatus() != VenueStatus.APPROVED || !venue.isActive()) {
            throw new IllegalArgumentException("Chỉ có thể lưu sân đang hoạt động và đã được xác minh.");
        }
        if (favoriteRepository.findByUserIdAndVenueId(user.getId(), venueId).isPresent()) return;
        VenueFavorite favorite = new VenueFavorite();
        favorite.setUserId(user.getId());
        favorite.setVenueId(venueId);
        favoriteRepository.save(favorite);
    }

    @Transactional
    public void removeFavorite(String email, Long venueId) {
        User user = findUser(email);
        favoriteRepository.deleteByUserIdAndVenueId(user.getId(), venueId);
    }

    private User findUser(String email) {
        return userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản."));
    }
}

