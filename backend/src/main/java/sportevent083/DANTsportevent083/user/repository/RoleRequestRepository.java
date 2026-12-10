package sportevent083.DANTsportevent083.user.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.user.entity.RoleRequest;

import java.util.List;

public interface RoleRequestRepository extends JpaRepository<RoleRequest, Long> {

    List<RoleRequest> findByUserIdOrderByCreatedAtDesc(Long userId);

    boolean existsByUserIdAndStatus(Long userId, RoleRequest.Status status);

    List<RoleRequest> findByStatusOrderByCreatedAtAsc(RoleRequest.Status status);

    List<RoleRequest> findAllByOrderByCreatedAtDesc();

    long countByStatus(RoleRequest.Status status);
}
