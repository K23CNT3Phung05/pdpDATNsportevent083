package sportevent083.DANTsportevent083.complaint.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sportevent083.DANTsportevent083.complaint.entity.ComplaintMessage;

import java.util.Collection;
import java.util.List;

public interface ComplaintMessageRepository extends JpaRepository<ComplaintMessage, Long> {
    List<ComplaintMessage> findByComplaintIdOrderByCreatedAtAsc(Long complaintId);

    List<ComplaintMessage> findByComplaintIdIn(Collection<Long> complaintIds);

    long countByComplaintId(Long complaintId);

    java.util.Optional<ComplaintMessage> findFirstByComplaintIdOrderByCreatedAtDesc(Long complaintId);
}
