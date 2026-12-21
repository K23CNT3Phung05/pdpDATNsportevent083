package sportevent083.DANTsportevent083.match.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng trận đấu trong giải: hai đội, giờ, sân, tỉ số
@Entity
@Table(name = "matches")
@Getter
@Setter
@NoArgsConstructor
public class MatchEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tournament_id")
    private Long tournamentId;

    @Column(name = "round_name", length = 100)
    private String roundName = "Vòng bảng";

    @Column(name = "team1_id")
    private Long team1Id;

    @Column(name = "team2_id")
    private Long team2Id;

    @Column(name = "team1_name", length = 150)
    private String team1Name;

    @Column(name = "team2_name", length = 150)
    private String team2Name;

    @Column(name = "team1_score")
    private Integer team1Score;

    @Column(name = "team2_score")
    private Integer team2Score;

    @Column(name = "match_time", nullable = false)
    private LocalDateTime matchTime;

    @Column(length = 255)
    private String location;

    @Column(nullable = false, length = 50)
    private String status = "SCHEDULED"; // SCHEDULED, ONGOING, COMPLETED, CANCELLED
}
