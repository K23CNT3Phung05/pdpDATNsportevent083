package sportevent083.DANTsportevent083.pickup.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * A pickup game ("kèo"). As on live apps, a host can open a game in two ways:
 * <ul>
 *   <li>from a booking already made: court, day and time come from the booking;</li>
 *   <li>before booking ("cáp kèo trước"): sport, day, time and the venue they want (or just an area);
 *       once enough people are in, the host books the court and attaches the booking.</li>
 * </ul>
 * The host decides who joins.
 */
@Entity
@Table(name = "pickup_games", indexes = {
        @Index(name = "idx_pickup_games_date", columnList = "play_date, status"),
        @Index(name = "idx_pickup_games_host", columnList = "host_id")
})
@Getter
@Setter
@NoArgsConstructor
public class PickupGame {

    public enum Status { OPEN, FULL, CLOSED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The court booking behind the game; null while the host has not booked yet. */
    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "host_id", nullable = false)
    private Long hostId;

    /** Venue the game is (or is meant to be) played at; null when the host only named an area. */
    @Column(name = "venue_id")
    private Long venueId;

    @Column(name = "sport_key", length = 50)
    private String sportKey;

    @Column(name = "sport_name", length = 100)
    private String sportName;

    /** Wanted area when no venue is chosen yet, e.g. "Quận 7, TP. Hồ Chí Minh". */
    @Column(name = "area", length = 150)
    private String area;

    @Column(name = "province_name", length = 100)
    private String provinceName;

    @Column(name = "play_date", nullable = false)
    private LocalDate playDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    /** Players still wanted, not counting the host's own group. */
    @Column(name = "needed_players", nullable = false)
    private Integer neededPlayers;

    /** "Mọi trình độ", "Mới chơi", "Trung bình", "Khá", "Giỏi". */
    @Column(length = 40)
    private String level;

    /** What each joining player chips in for the court (0 = free); the host collects it at the venue. */
    @Column(name = "price_per_player")
    private Double pricePerPlayer;

    @Column(length = 500)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.OPEN;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = createdAt;
        if (status == null) status = Status.OPEN;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
