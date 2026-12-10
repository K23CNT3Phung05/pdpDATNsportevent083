package sportevent083.DANTsportevent083.promotion.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * A price adjustment a venue owner sets for certain days and hours.
 * percent < 0 is a discount (giờ vàng), percent > 0 is a surcharge (giờ cao điểm, cuối tuần).
 */
@Entity
@Table(name = "price_rules")
@Getter
@Setter
@NoArgsConstructor
public class PriceRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(nullable = false, length = 100)
    private String name;

    /** ISO days, 1 = Monday ... 7 = Sunday, comma separated. Empty means every day. */
    @Column(name = "days_of_week", length = 20)
    private String daysOfWeek;

    /** Null start/end means the whole day. */
    @Column(name = "start_time")
    private LocalTime startTime;

    @Column(name = "end_time")
    private LocalTime endTime;

    @Column(nullable = false)
    private Integer percent;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Set<Integer> days() {
        if (daysOfWeek == null || daysOfWeek.isBlank()) return Set.of(1, 2, 3, 4, 5, 6, 7);
        return Arrays.stream(daysOfWeek.split(",")).map(String::trim).filter(s -> s.matches("[1-7]"))
                .map(Integer::parseInt).collect(Collectors.toSet());
    }

    /** A slot gets the rule when its date is one of the rule's days and its start time is inside the rule's hours. */
    public boolean matches(LocalDate date, LocalTime slotStart) {
        if (!active) return false;
        DayOfWeek dow = date.getDayOfWeek();
        if (!days().contains(dow.getValue())) return false;
        if (startTime == null || endTime == null) return true;
        return !slotStart.isBefore(startTime) && slotStart.isBefore(endTime);
    }
}
