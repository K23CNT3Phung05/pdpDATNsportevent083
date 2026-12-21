package sportevent083.DANTsportevent083.promotion.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** A discount voucher owned by one customer (welcome gift or redeemed with points). */
@Entity
@Table(name = "user_vouchers")
@Getter
@Setter
@NoArgsConstructor
public class UserVoucher {

    public enum Type { AMOUNT, PERCENT }
    public enum Status { AVAILABLE, USED, EXPIRED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 120)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "discount_type", nullable = false, length = 10)
    private Type discountType;

    /** Amount in VND for AMOUNT, percent (1..100) for PERCENT. */
    @Column(name = "discount_value", nullable = false)
    private Double discountValue;

    @Column(name = "max_discount")
    private Double maxDiscount;

    @Column(name = "min_spend")
    private Double minSpend = 0.0;

    @Column(length = 30)
    private String source;

    /** The admin promotion that issued this voucher, null for welcome gifts and point rewards. */
    @Column(name = "campaign_id")
    private Long campaignId;

    @Column(name = "points_spent")
    private Integer pointsSpent = 0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Status status = Status.AVAILABLE;

    @Column(name = "used_booking_id")
    private Long usedBookingId;

    @Column(name = "used_at")
    private LocalDateTime usedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = Status.AVAILABLE;
        if (minSpend == null) minSpend = 0.0;
    }

    public boolean isUsable() {
        return status == Status.AVAILABLE && expiresAt.isAfter(LocalDateTime.now());
    }

    /** Discount this voucher gives on the given amount, 0 when the minimum spend is not met. */
    public double discountFor(double amount) {
        if (amount <= 0 || amount < (minSpend == null ? 0 : minSpend)) return 0;
        double d = discountType == Type.PERCENT ? amount * discountValue / 100.0 : discountValue;
        if (maxDiscount != null && maxDiscount > 0) d = Math.min(d, maxDiscount);
        return Math.min(Math.round(d), amount);
    }
}
