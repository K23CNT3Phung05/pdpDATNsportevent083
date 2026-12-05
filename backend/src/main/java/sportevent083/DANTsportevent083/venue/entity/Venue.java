package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "venues")
@Getter
@Setter
@NoArgsConstructor
public class Venue {

    public static final String DEFAULT_SLOTS =
            "06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 255)
    private String address;

    @Column(name = "province_name", length = 100)
    private String provinceName;

    @Column(name = "sport_name", length = 100)
    private String sportName = "Bóng đá";

    @Column(name = "sport_key", length = 50)
    private String sportKey = "football";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "price_per_hour", nullable = false)
    private Double pricePerHour;

    @Column
    private Double latitude;

    @Column
    private Double longitude;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column
    private Double rating = 0.0;

    @Column(name = "review_count")
    private Integer reviewCount = 0;

    @Column(length = 50)
    private String badge;

    @Column(name = "time_slots", length = 500)
    private String slots;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VenueStatus status = VenueStatus.PENDING;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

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
            status = VenueStatus.PENDING;
        }
        active = true;
        if (sportName == null || sportName.isBlank()) {
            sportName = "Bóng đá";
        }
        if (sportKey == null || sportKey.isBlank()) {
            sportKey = "football";
        }
        if (rating == null) {
            rating = 0.0;
        }
        if (reviewCount == null) {
            reviewCount = 0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
