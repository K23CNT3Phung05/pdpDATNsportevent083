package sportevent083.DANTsportevent083.admin.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.admin.entity.AdminLog;

@Repository
public interface AdminLogRepository extends JpaRepository<AdminLog, Long> {
}