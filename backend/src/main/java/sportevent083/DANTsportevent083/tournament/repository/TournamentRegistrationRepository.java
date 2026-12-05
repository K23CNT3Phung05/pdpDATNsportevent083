package sportevent083.DANTsportevent083.tournament.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.tournament.entity.TournamentRegistration;

import java.util.List;

@Repository
public interface TournamentRegistrationRepository extends JpaRepository<TournamentRegistration, Long> {

    List<TournamentRegistration> findByTournamentIdOrderByCreatedAtDesc(Long tournamentId);

    List<TournamentRegistration> findByUserIdOrderByCreatedAtDesc(Long userId);

    long countByTournamentIdAndStatusNot(Long tournamentId, String excludedStatus);

    boolean existsByTournamentIdAndTeamNameIgnoreCaseAndStatusNot(Long tournamentId, String teamName, String excludedStatus);
}
