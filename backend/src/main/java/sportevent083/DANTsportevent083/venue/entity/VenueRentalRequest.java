package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * A tournament organizer asking a court owner to rent a slot for a match. Only the owner can accept;
 * accepting books the slot for the organizer so it shows on the owner's schedule and revenue.
 */
@Entity
@Table(name = "venue_rental_requests", indexes = {
        @Index(name = "idx_rental_venue", columnList = "venue_id"),
        @Index(name = "idx_rental_organizer", columnList = "organizer_id")})
@Getter
@Setter
@NoArgsConstructor
public class VenueRentalRequest {
    public enum Status { PENDING, APPROVED, REJECTED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "tournament_id", nullable = false)
    private Long tournamentId;

    @Column(name = "organizer_id", nullable = false)
    private Long organizerId;

    @Column(name = "play_date", nullable = false)
    private LocalDate playDate;

    @Column(name = "time_slot", nullable = false, length = 40)
    private String timeSlot;

    @Column(name = "match_label", length = 150)
    private String matchLabel;

    @Column(length = 500)
    private String note;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.PENDING;

    /** Price the owner agreed to; defaults to the listed price of the slot. */
    @Column(name = "agreed_price")
    private Double agreedPrice;

    @Column(name = "owner_note", length = 300)
    private String ownerNote;

    @Column(name = "booking_id")
    private Long bookingId;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
