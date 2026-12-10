package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * A slot (or a whole day) the court owner has taken off sale: maintenance, a private hold, a holiday.
 * Customers cannot book a blocked slot.
 */
@Entity
@Table(name = "venue_blocks", indexes = @Index(name = "idx_venue_blocks_venue_date", columnList = "venue_id, block_date"))
@Getter
@Setter
@NoArgsConstructor
public class VenueBlock {
    /** timeSlot value meaning the whole day is closed. */
    public static final String WHOLE_DAY = "ALL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "block_date", nullable = false)
    private LocalDate blockDate;

    /** A slot label such as "17:00 - 18:30", or ALL for the whole day. */
    @Column(name = "time_slot", nullable = false, length = 40)
    private String timeSlot;

    @Column(length = 200)
    private String reason;

    /** 1-based court closed by this block; null closes every court of the venue. */
    @Column(name = "court_no")
    private Integer courtNo;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public boolean covers(String slotLabel) {
        return WHOLE_DAY.equals(timeSlot) || (slotLabel != null && timeSlot.equalsIgnoreCase(slotLabel.trim()));
    }
}
