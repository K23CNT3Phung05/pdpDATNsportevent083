package sportevent083.DANTsportevent083.tournament.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

// CN: Bảng giải đấu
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
    private String name;

    @Column(length = 100)
    private String sport = "Bóng đá";

    @Column(length = 255)
    private String location;

    /** Map pin of the playing ground, so teams can find it and see courts nearby. */
    @Column
    private Double latitude;

    @Column
    private Double longitude;

    @Column
    private Double fee = 0.0;

    @Column(length = 500)
    private String categories = "Hạng mục chung";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String rules;

    @Column(columnDefinition = "TEXT")
    private String prizes;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(name = "organizer_id", nullable = false)
    private Long organizerId;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "max_teams", nullable = false)
    private Integer maxTeams;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TournamentStatus status = TournamentStatus.PENDING;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    /** Final results, filled in by the organizer when the event closes. */
    @Column(length = 150)
    private String champion;

    @Column(name = "runner_up", length = 150)
    private String runnerUp;

    @Column(name = "third_place", length = 150)
    private String thirdPlace;

    @Column(name = "top_scorer", length = 150)
    private String topScorer;

    @Column(name = "best_player", length = 150)
    private String bestPlayer;

    @Column(name = "award_note", length = 1000)
    private String awardNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) status = TournamentStatus.PENDING;
        if (sport == null || sport.isBlank()) sport = "Bóng đá";
        if (fee == null) fee = 0.0;
        if (categories == null || categories.isBlank()) categories = "Hạng mục chung";
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
