package sportevent083.DANTsportevent083.sport.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

// CN: Bảng môn thể thao
@Entity
@Table(name = "sports")
@Getter
@Setter
@NoArgsConstructor
public class Sport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String name; // Tên môn (Bóng đá, Cầu lông, Tennis,...)

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Stable key used by the frontend for icons/illustrations and by venues (sport_key). */
    @Column(length = 50)
    private String slug;

    /** Lower numbers are shown first; popular sports come first. */
    @Column(name = "sort_order")
    private Integer sortOrder;
}
