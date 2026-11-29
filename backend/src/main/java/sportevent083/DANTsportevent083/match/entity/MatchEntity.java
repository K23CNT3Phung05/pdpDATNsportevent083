package sportevent083.DANTsportevent083.match.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "matches")
@Getter
@Setter
@NoArgsConstructor
public class MatchEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team1_id", nullable = false)
    private Long team1Id;

    @Column(name = "team2_id", nullable = false)
    private Long team2Id;

    @Column(name = "match_time", nullable = false)
    private LocalDateTime matchTime;

    @Column(length = 255)
    private String location;

    @Column(nullable = false, length = 50)
    private String status = "SCHEDULED";
}