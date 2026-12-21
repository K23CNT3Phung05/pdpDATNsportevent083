package sportevent083.DANTsportevent083.tournament.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDateTime;

// CN: Bảng đội đăng ký tham gia giải
@Entity
@Table(name = "tournament_registrations")
@Getter
@Setter
@NoArgsConstructor
public class TournamentRegistration {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reg_code", nullable = false, unique = true, length = 30)
    private String regCode;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "team_name", nullable = false, length = 150)
    private String teamName;

    @Column(name = "captain_name", nullable = false, length = 120)
    private String captainName;

    @Column(nullable = false, length = 25)
    private String phone;

    @Column(length = 150)
    private String email;

    @Column(length = 150)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod = PaymentMethod.CASH;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Column
    private Double fee = 0.0;

    @Column(length = 500)
    private String note;

    @Column(nullable = false, length = 20)
    private String status = "PENDING"; // PENDING, APPROVED, REJECTED

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    /** Players in the team, captain included. */
    @Column(name = "member_count")
    private Integer memberCount = 1;

    /** Roster, one player per line (optional). */
    @Column(name = "members", length = 2000)
    private String members;

    /** When the organizer confirmed the fee was received. */
    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (memberCount == null || memberCount < 1) memberCount = 1;
        if (status == null || status.isBlank()) status = "PENDING";
        if (paymentMethod == null) paymentMethod = PaymentMethod.CASH;
        if (paymentStatus == null) paymentStatus = PaymentStatus.PENDING;
        if (fee == null) fee = 0.0;
    }
}
