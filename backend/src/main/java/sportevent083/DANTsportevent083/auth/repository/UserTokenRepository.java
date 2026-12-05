package sportevent083.DANTsportevent083.auth.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.auth.entity.UserToken;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserTokenRepository extends JpaRepository<UserToken, Long> {

    Optional<UserToken> findByTokenAndIsRevokedFalse(String token);

    List<UserToken> findByUserIdAndIsRevokedFalse(Long userId);

    void deleteByUserId(Long userId);
}
