package sportevent083.DANTsportevent083.complaint.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * One message in a complaint's conversation: the reporter adds details or answers a question, the partner responsible
 * (court owner / organizer) explains their side, the admin asks and decides. Everyone in the case sees the thread.
 */
@Entity
@Table(name = "complaint_messages", indexes = @Index(name = "idx_complaint_messages_complaint", columnList = "complaint_id"))
@Getter
@Setter
@NoArgsConstructor
public class ComplaintMessage {
    public enum Side { REPORTER, PARTNER, ADMIN }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "complaint_id", nullable = false)
    private Long complaintId;

    @Column(name = "author_id", nullable = false)
    private Long authorId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Side side;

    @Column(nullable = false, length = 1000)
    private String content;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
