package sportevent083.DANTsportevent083.tournament.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "tournaments")
@Getter
@Setter
@NoArgsConstructor
public class Tournament {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name; // Tên giải đấu

    @Column(columnDefinition = "TEXT")
    private String description; // Mô tả chi tiết thể thức, giải thưởng

    @Column(name = "organizer_id", nullable = false)
    private Long organizerId; // ID của nhà tổ chức (User có role ORGANIZER hoặc ADMIN)

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate; // Ngày khởi tranh

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate; // Ngày kết thúc

    @Column(name = "max_teams", nullable = false)
    private Integer maxTeams; // Số lượng đội tối đa tham gia

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TournamentStatus status = TournamentStatus.PENDING;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason; // Lý do từ chối nếu Admin không duyệt

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) {
            status = TournamentStatus.PENDING;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}