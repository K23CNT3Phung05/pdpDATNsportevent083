package sportevent083.DANTsportevent083.complaint.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** A complaint or a report of a rule violation, sent by any signed-in user and handled by an admin. */
@Entity
@Table(name = "complaints", indexes = {
        @Index(name = "idx_complaints_status", columnList = "status"),
        @Index(name = "idx_complaints_reporter", columnList = "reporter_id")})
@Getter
@Setter
@NoArgsConstructor
public class Complaint {
    public enum TargetType { BOOKING, VENUE, TOURNAMENT, REVIEW, ORDER, OTHER }

    public enum Status { OPEN, IN_PROGRESS, RESOLVED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(name = "reporter_id", nullable = false)
    private Long reporterId;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 20)
    private TargetType targetType = TargetType.OTHER;

    @Column(name = "target_id")
    private Long targetId;

    /** Human-readable name of what is reported (court name, booking code...), resolved when filed. */
    @Column(name = "target_label", length = 200)
    private String targetLabel;

    /** The partner responsible for the target (court owner or organizer), so they can be informed. */
    @Column(name = "responsible_id")
    private Long responsibleId;

    @Column(nullable = false, length = 120)
    private String subject;

    @Column(nullable = false, length = 2000)
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.OPEN;

    @Column(length = 1000)
    private String resolution;

    @Column(name = "handled_at")
    private LocalDateTime handledAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
