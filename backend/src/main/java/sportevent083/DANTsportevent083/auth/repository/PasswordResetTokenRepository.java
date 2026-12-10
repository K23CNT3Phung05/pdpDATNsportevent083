package sportevent083.DANTsportevent083.auth.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.auth.entity.PasswordResetToken;

import java.util.List;
import java.util.Optional;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {

    Optional<PasswordResetToken> findTopByUserIdAndUsedFalseOrderByCreatedAtDesc(Long userId);

    List<PasswordResetToken> findByUserIdAndUsedFalse(Long userId);
}
