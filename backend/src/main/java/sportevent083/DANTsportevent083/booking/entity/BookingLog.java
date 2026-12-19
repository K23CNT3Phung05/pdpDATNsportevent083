package sportevent083.DANTsportevent083.booking.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sportevent083.DANTsportevent083.common.entity.ActivityLog;

/**
 * Append-only history of one booking: who changed what and when (status, money, price, court, schedule).
 * Stored in activity_logs with log_type BOOKING. Rows are written by {@link BookingAuditListener}
 * and never updated or deleted by the application.
 */
@Entity
@DiscriminatorValue("BOOKING")
@Getter
@Setter
@NoArgsConstructor
public class BookingLog extends ActivityLog {

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "actor_email", length = 150)
    private String actorEmail;

    @Column(name = "actor_name", length = 120)
    private String actorName;
}
