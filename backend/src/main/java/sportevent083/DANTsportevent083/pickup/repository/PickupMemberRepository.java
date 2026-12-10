package sportevent083.DANTsportevent083.pickup.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.pickup.entity.PickupMember;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PickupMemberRepository extends JpaRepository<PickupMember, Long> {

    List<PickupMember> findByGameIdOrderByCreatedAtAsc(Long gameId);

    List<PickupMember> findByGameIdIn(Collection<Long> gameIds);

    List<PickupMember> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<PickupMember> findFirstByGameIdAndUserIdAndStatusIn(Long gameId, Long userId, Collection<PickupMember.Status> statuses);
}
