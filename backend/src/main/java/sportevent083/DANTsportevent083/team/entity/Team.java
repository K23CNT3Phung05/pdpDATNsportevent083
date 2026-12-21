package sportevent083.DANTsportevent083.team.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng đội thi đấu
@Entity
@Table(name = "teams")
@Getter
@Setter
@NoArgsConstructor
public class Team {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 100)
    private String sport = "Bóng đá";

    @Column(name = "captain_name", length = 120)
    private String captainName;

    @Column(length = 25)
    private String phone;

    @Column(name = "member_count")
    private Integer memberCount = 1;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "captain_id", nullable = false)
    private Long captainId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (sport == null || sport.isBlank()) sport = "Bóng đá";
        if (memberCount == null || memberCount < 1) memberCount = 1;
    }
}
