package sportevent083.DANTsportevent083.common.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Every audit entry of the system lives in one table, activity_logs; the log_type column tells them apart:
 * BOOKING (history of one booking) or ADMIN (an action of the administrator).
 */
@Entity
@Table(name = "activity_logs", indexes = @Index(name = "idx_activity_logs_booking", columnList = "booking_id"))
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "log_type", length = 20)
public abstract class ActivityLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "action", nullable = false, length = 60)
    private String action;

    @Column(name = "detail", length = 500)
    private String detail;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
