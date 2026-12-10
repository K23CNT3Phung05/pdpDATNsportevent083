package sportevent083.DANTsportevent083.booking.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Append-only history of one booking: who changed what and when (status, money, price, court, schedule).
 * Rows are written by {@link BookingAuditListener} and never updated or deleted by the application.
 */
@Entity
@Table(name = "booking_logs", indexes = @Index(name = "idx_booking_logs_booking", columnList = "booking_id"))
@Getter
@Setter
@NoArgsConstructor
public class BookingLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_id", nullable = false)
    private Long bookingId;

    @Column(name = "actor_email", length = 150)
    private String actorEmail;

    @Column(name = "actor_name", length = 120)
    private String actorName;

    @Column(name = "action", nullable = false, length = 60)
    private String action;

    @Column(name = "detail", length = 400)
    private String detail;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
