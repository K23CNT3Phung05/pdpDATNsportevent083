package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng đánh giá sân
@Entity
@Table(name = "venue_reviews", uniqueConstraints = @UniqueConstraint(name = "uk_venue_review_booking", columnNames = "booking_id"), indexes = @Index(name = "idx_venue_reviews_venue_created", columnList = "venue_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
public class VenueReview {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "booking_id", nullable = false, unique = true)
    private Long bookingId;

    @Column(nullable = false)
    private Integer rating;

    @Column(length = 1000)
    private String comment;

    /** Hidden by an admin for breaking the content rules; not shown publicly nor counted in the rating. */
    @Column(columnDefinition = "boolean default false")
    private Boolean hidden = false;

    @Column(name = "hidden_reason", length = 255)
    private String hiddenReason;

    /** The court owner's public answer to this review. */
    @Column(name = "owner_reply", length = 1000)
    private String ownerReply;

    @Column(name = "owner_replied_at")
    private LocalDateTime ownerRepliedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}

