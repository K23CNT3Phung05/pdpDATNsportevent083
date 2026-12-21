package sportevent083.DANTsportevent083.ai.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sportevent083.DANTsportevent083.common.entity.BaseEntity;

// CN: Bảng lưu lịch sử hỏi đáp với trợ lý AI
@Entity
@Table(name = "ai_logs")
@Getter
@Setter
@NoArgsConstructor
public class AiLog extends sportevent083.DANTsportevent083.common.entity.BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId; // ID người dùng đặt câu hỏi (có thể null nếu khách vãng lai)

    @Column(nullable = false, columnDefinition = "TEXT")
    private String prompt; // Nội dung câu hỏi

    @Column(nullable = false, columnDefinition = "TEXT")
    private String response; // Nội dung AI trả lời
}