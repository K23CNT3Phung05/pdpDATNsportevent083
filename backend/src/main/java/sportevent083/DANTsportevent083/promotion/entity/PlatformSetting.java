package sportevent083.DANTsportevent083.promotion.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * How SportEvent earns: a share of every court booked through the app and of every shop order, plus the account
 * owners pay that share into. A single row (id 1), edited by the admin.
 */
@Entity
@Table(name = "platform_settings")
@Getter
@Setter
@NoArgsConstructor
public class PlatformSetting {

    @Id
    private Long id = 1L;

    /** Percent of the court price of a booking made by a customer in the app (walk-ins the owner types in are free). */
    @Column(name = "booking_fee_percent", nullable = false)
    private Double bookingFeePercent = 5.0;

    /** Percent of a completed shop order (counter or home delivery). */
    @Column(name = "shop_fee_percent", nullable = false)
    private Double shopFeePercent = 3.0;

    @Column(name = "bank_bin", length = 12)
    private String bankBin;

    @Column(name = "bank_account_no", length = 30)
    private String bankAccountNo;

    @Column(name = "bank_account_name", length = 80)
    private String bankAccountName;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
