package sportevent083.DANTsportevent083.booking.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

// CN: Bảng lịch đặt sân: khách, sân, sân con, ngày giờ, giá, voucher, thanh toán, trạng thái
@Entity
@Table(name = "bookings")
@EntityListeners(BookingAuditListener.class)
@Getter
@Setter
@NoArgsConstructor
public class Booking {

    /** Values as last read or written, so the audit listener can log what changed. Not stored. */
    @Transient
    private transient BookingAuditListener.Snapshot auditSnapshot;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_code", length = 30, unique = true)
    private String bookingCode;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "venue_id", nullable = false)
    private Long venueId;

    @Column(name = "booking_date", nullable = false)
    private LocalDate bookingDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "time_slot", length = 50)
    private String timeSlot;

    @Column(name = "customer_name", length = 120)
    private String customerName;

    @Column(name = "customer_phone", length = 25)
    private String customerPhone;

    @Column(name = "customer_email", length = 150)
    private String customerEmail;

    @Column(length = 500)
    private String note;

    @Column(name = "total_price", nullable = false)
    private Double totalPrice;

    /** Court price before time-slot/weekend rules. */
    @Column(name = "base_price")
    private Double basePrice;

    /** Total percent of the price rules applied (negative = discount). */
    @Column(name = "price_adjust_percent")
    private Integer priceAdjustPercent;

    @Column(name = "price_rules_note", length = 255)
    private String priceRulesNote;

    @Column(name = "voucher_code", length = 40)
    private String voucherCode;

    /** Voucher discount. Vouchers are issued by the platform, which pays this amount back to the venue owner. */
    @Column(name = "discount_amount")
    private Double discountAmount;

    /** When the platform paid the owner back the voucher discount of this booking (monthly settlement). */
    @Column(name = "voucher_settled_at")
    private LocalDateTime voucherSettledAt;

    @Column(name = "points_earned")
    private Integer pointsEarned;

    /** Shared by all bookings created together as one weekly recurring booking. */
    @Column(name = "series_code", length = 30)
    private String seriesCode;

    @Column(name = "reminder_sent", columnDefinition = "boolean default false")
    private Boolean reminderSent = false;

    /** Booked by the owner for a customer who phoned or came to the counter; the account on it is the owner's. */
    @Column(name = "walk_in", columnDefinition = "boolean default false")
    private Boolean walkIn = false;

    public boolean isWalkInBooking() {
        return Boolean.TRUE.equals(walkIn);
    }

    @Column(name = "cancel_reason", length = 255)
    private String cancelReason;

    /** When the owner confirmed at the counter that the customer arrived (QR scan or code entry). */
    @Column(name = "checked_in_at")
    private LocalDateTime checkedInAt;

    /** 1-based court inside the venue; null on bookings made before courts existed (= court 1). */
    @Column(name = "court_no")
    private Integer courtNo;

    /* ---- Deposit by bank transfer (VietQR). Amounts are always computed on the server. ---- */

    /** Amount the customer must transfer to hold the slot; 0/null = no deposit asked. */
    @Column(name = "deposit_amount")
    private Double depositAmount;

    /** Money the owner has confirmed receiving so far (deposit, then the rest at the counter). */
    @Column(name = "paid_amount")
    private Double paidAmount;

    /** A pending booking waiting for its deposit is released automatically after this moment. */
    @Column(name = "hold_until")
    private LocalDateTime holdUntil;

    /** When the customer pressed "I have transferred"; the owner still has to confirm the money arrived. */
    @Column(name = "transfer_claimed_at")
    private LocalDateTime transferClaimedAt;

    @Column(name = "deposit_confirmed_at")
    private LocalDateTime depositConfirmedAt;

    /** Money to give back after a cancellation of a booking that had been paid (fully or the deposit). */
    @Column(name = "refund_amount")
    private Double refundAmount;

    @Column(name = "refunded_at")
    private LocalDateTime refundedAt;

    public double paidOrZero() {
        return paidAmount == null ? 0 : paidAmount;
    }

    public double depositOrZero() {
        return depositAmount == null ? 0 : depositAmount;
    }

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod = PaymentMethod.CASH;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) status = BookingStatus.PENDING;
        if (paymentMethod == null) paymentMethod = PaymentMethod.CASH;
        if (paymentStatus == null) paymentStatus = PaymentStatus.PENDING;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
