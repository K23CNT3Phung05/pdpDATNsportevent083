package sportevent083.DANTsportevent083.complaint.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.complaint.entity.Complaint;

import java.util.List;

public interface ComplaintRepository extends JpaRepository<Complaint, Long> {
    List<Complaint> findAllByOrderByCreatedAtDesc();

    List<Complaint> findByReporterIdOrderByCreatedAtDesc(Long reporterId);

    List<Complaint> findByResponsibleIdOrderByCreatedAtDesc(Long responsibleId);

    long countByStatus(Complaint.Status status);

    boolean existsByCode(String code);
}
