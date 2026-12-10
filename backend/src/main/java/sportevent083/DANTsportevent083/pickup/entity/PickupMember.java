package sportevent083.DANTsportevent083.pickup.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** A player's request to join a pickup game, and the host's answer. */
@Entity
@Table(name = "pickup_members", indexes = {
        @Index(name = "idx_pickup_members_game", columnList = "game_id"),
        @Index(name = "idx_pickup_members_user", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
public class PickupMember {

    public enum Status { PENDING, ACCEPTED, REJECTED, LEFT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "game_id", nullable = false)
    private Long gameId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** How many people come with this request (the player plus friends). */
    @Column(nullable = false)
    private Integer players = 1;

    @Column(length = 200)
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = Status.PENDING;
        if (players == null || players < 1) players = 1;
    }
}
