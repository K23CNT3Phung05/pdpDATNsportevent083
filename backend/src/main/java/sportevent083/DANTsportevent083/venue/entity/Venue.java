package sportevent083.DANTsportevent083.venue.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng sân: địa chỉ, vị trí bản đồ, giá, khung giờ, sân con, trạng thái duyệt
@Entity
@Table(name = "venues")
@Getter
@Setter
@NoArgsConstructor
public class Venue {

    /** Facilities shown on the court page and used as search filters, stored comma-separated. */
    @Column(length = 500)
    private String amenities;

    /** e.g. "Sân 5 người", "Sân 7 người", "Sân đơn". */
    @Column(name = "court_type", length = 80)
    private String courtType;

    /** e.g. "Cỏ nhân tạo", "Sàn gỗ", "Thảm PU". */
    @Column(length = 80)
    private String surface;

    /** The court's own cancellation terms, shown before booking. */
    @Column(name = "cancellation_policy", length = 500)
    private String cancellationPolicy;

    /**
     * Names of the playable courts inside this venue, comma-separated ("Sân 1,Sân 2,Sân 3").
     * Blank means a single court. A booking takes one court for one slot, so a slot is sold out
     * only when every court is taken.
     */
    @Column(name = "court_names", length = 500)
    private String courtNames;

    /** Phone customers call or message on Zalo; falls back to the owner's phone when blank. */
    @Column(name = "contact_phone", length = 20)
    private String contactPhone;

    /**
     * Percent of the court price the customer transfers upfront to hold the slot (0 = pay at the venue).
     * Requires the owner's bank account so the customer can be shown a VietQR code.
     */
    @Column(name = "deposit_percent")
    private Integer depositPercent = 0;

    /**
     * The owner takes part in the SportEvent voucher programme: customers may use platform vouchers here and the
     * platform pays the owner back the discount each month. New venues opt in explicitly; venues created before the
     * programme existed (null) stay enrolled.
     */
    @Column(name = "accepts_platform_vouchers")
    private Boolean acceptsPlatformVouchers;

    public static final int MAX_COURTS = 20;

    public boolean takesPlatformVouchers() {
        return acceptsPlatformVouchers == null || acceptsPlatformVouchers;
    }

    /** The courts in order; never empty. */
    public java.util.List<String> courtList() {
        if (courtNames == null || courtNames.isBlank()) return java.util.List.of("Sân 1");
        java.util.List<String> list = java.util.Arrays.stream(courtNames.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).toList();
        return list.isEmpty() ? java.util.List.of("Sân 1") : list;
    }

    /** Court name for a 1-based court number (old bookings without a number sit on court 1). */
    public String courtName(Integer courtNo) {
        java.util.List<String> list = courtList();
        int i = courtNo == null ? 0 : courtNo - 1;
        return i >= 0 && i < list.size() ? list.get(i) : "Sân " + (i + 1);
    }

    public int depositPercentOrZero() {
        return depositPercent == null ? 0 : Math.max(0, Math.min(100, depositPercent));
    }

    public static final String DEFAULT_SLOTS =
            "06:00 - 07:30,07:30 - 09:00,09:00 - 10:30,15:00 - 16:30,17:00 - 18:30,19:00 - 20:30,20:30 - 22:00";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 255)
    private String address;

    @Column(name = "province_name", length = 100)
    private String provinceName;

    @Column(name = "sport_name", length = 100)
    private String sportName = "Bóng đá";

    @Column(name = "sport_key", length = 50)
    private String sportKey = "football";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "price_per_hour", nullable = false)
    private Double pricePerHour;

    @Column
    private Double latitude;

    @Column
    private Double longitude;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column
    private Double rating = 0.0;

    @Column(name = "review_count")
    private Integer reviewCount = 0;

    @Column(length = 50)
    private String badge;

    @Column(name = "time_slots", length = 500)
    private String slots;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VenueStatus status = VenueStatus.PENDING;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) {
            status = VenueStatus.PENDING;
        }
        active = true;
        if (sportName == null || sportName.isBlank()) {
            sportName = "Bóng đá";
        }
        if (sportKey == null || sportKey.isBlank()) {
            sportKey = "football";
        }
        if (rating == null) {
            rating = 0.0;
        }
        if (reviewCount == null) {
            reviewCount = 0;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
