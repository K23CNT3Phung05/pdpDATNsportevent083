package sportevent083.DANTsportevent083.promotion.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * One owner's month, closed by the admin: the platform fee the owner owed, the voucher discounts SportEvent owed the
 * owner, and the net that changed hands. Figures are kept as they were on that day.
 */
@Entity
@Table(name = "monthly_settlements", uniqueConstraints = @UniqueConstraint(name = "uk_settlement_owner_month", columnNames = {"owner_id", "settle_month"}))
@Getter
@Setter
@NoArgsConstructor
public class MonthlySettlement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    /** yyyy-MM */
    @Column(name = "settle_month", nullable = false, length = 7)
    private String month;

    @Column(name = "booking_count")
    private Integer bookingCount;

    @Column(name = "booking_base")
    private Double bookingBase;

    @Column(name = "booking_fee_percent")
    private Double bookingFeePercent;

    @Column(name = "booking_fee")
    private Double bookingFee;

    @Column(name = "shop_base")
    private Double shopBase;

    @Column(name = "shop_fee_percent")
    private Double shopFeePercent;

    @Column(name = "shop_fee")
    private Double shopFee;

    @Column(name = "voucher_amount")
    private Double voucherAmount;

    /** Fee minus vouchers: above 0 the owner paid SportEvent, below 0 SportEvent paid the owner. */
    @Column(name = "net_amount")
    private Double netAmount;

    @Column(name = "settled_at")
    private LocalDateTime settledAt;

    @Column(name = "settled_by", length = 120)
    private String settledBy;
}
