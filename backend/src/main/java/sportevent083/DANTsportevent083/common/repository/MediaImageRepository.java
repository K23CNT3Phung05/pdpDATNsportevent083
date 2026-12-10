package sportevent083.DANTsportevent083.common.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.common.entity.MediaImage;

import java.util.List;

public interface MediaImageRepository extends JpaRepository<MediaImage, Long> {
    List<MediaImage> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
}
