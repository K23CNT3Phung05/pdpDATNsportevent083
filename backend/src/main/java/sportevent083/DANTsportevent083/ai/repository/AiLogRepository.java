package sportevent083.DANTsportevent083.ai.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.ai.entity.AiLog;

import java.util.List;

@Repository
public interface AiLogRepository extends JpaRepository<AiLog, Long> {

    // Lấy lịch sử chat AI theo ID người dùng
    List<AiLog> findByUserIdOrderByCreatedAtDesc(Long userId);
}