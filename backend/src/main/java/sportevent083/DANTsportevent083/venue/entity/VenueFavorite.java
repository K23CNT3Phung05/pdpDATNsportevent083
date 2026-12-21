package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng sân yêu thích của khách
@Entity
@Table(name = "venue_favorites", uniqueConstraints = @UniqueConstraint(name = "uk_venue_favorite_user_venue", columnNames = {"user_id", "venue_id"}), indexes = @Index(name = "idx_venue_favorites_user", columnList = "user_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
public class VenueFavorite {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}

