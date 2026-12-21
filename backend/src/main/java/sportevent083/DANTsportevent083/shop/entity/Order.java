package sportevent083.DANTsportevent083.shop.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

// CN: Bảng đơn hàng shop: món, số lượng, tiền, cách nhận, phí ship, vận chuyển, trạng thái
@Entity
@Table(name = "shop_orders")
@Getter
@Setter
@NoArgsConstructor
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_code", length = 30, unique = true)
    private String orderCode;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "product_id")
    private Long productId;

    @Column(name = "booking_id")
    private Long bookingId;

    @Enumerated(EnumType.STRING)
    @Column(name = "fulfillment_type", length = 20)
    private FulfillmentType fulfillmentType = FulfillmentType.DELIVERY;

    @Column(name = "venue_id")
    private Long venueId;

    @Column(name = "venue_name", length = 150)
    private String venueName;

    @Column(name = "product_name", length = 150)
    private String productName;

    @Column
    private Integer quantity = 1;

    @Column(name = "unit_price")
    private Double unitPrice = 0.0;

    @Column(name = "total_amount", nullable = false)
    private Double totalAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrderStatus status = OrderStatus.PENDING;

    @Column(name = "shipping_address", nullable = false, length = 255)
    private String shippingAddress;

    @Column(nullable = false, length = 20)
    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod = PaymentMethod.CASH;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 20)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** Court the counter should bring the order to, copied from the customer's booking when the order is placed. */
    @Column(name = "court_name", length = 80)
    private String courtName;

    /** Time slot of that booking, so staff know when the customer is on the court. */
    @Column(name = "serve_slot", length = 30)
    private String serveSlot;

    @Column(name = "serve_date")
    private java.time.LocalDate serveDate;

    /** Booking the order is delivered to. Unlike bookingId, it does not put the order on that booking's bill. */
    @Column(name = "served_booking_id")
    private Long servedBookingId;

    @Column(name = "customer_name", length = 120)
    private String customerName;

    @Column(name = "delivery_note", length = 200)
    private String deliveryNote;

    /** When the customer pressed "Tôi đã chuyển khoản"; the shop then checks its account. */
    @Column(name = "transfer_claimed_at")
    private LocalDateTime transferClaimedAt;

    /** Home delivery: the shop that sells is the one that ships. Who carries it and the waybill / shipper phone. */
    @Column(length = 40)
    private String carrier;

    @Column(name = "tracking_code", length = 60)
    private String trackingCode;

    @Column(name = "shipped_at")
    private LocalDateTime shippedAt;

    /** Shipping fee the customer paid, already inside totalAmount. */
    @Column(name = "shipping_fee")
    private Double shippingFee;

    /** Where the customer pinned the delivery and the road distance from the shop it was priced on. */
    @Column(name = "delivery_lat")
    private Double deliveryLat;

    @Column(name = "delivery_lng")
    private Double deliveryLng;

    @Column(name = "distance_km")
    private Double distanceKm;

    /** Delivery window promised when the order was placed. */
    @Column(name = "expected_from")
    private java.time.LocalDate expectedFrom;

    @Column(name = "expected_to")
    private java.time.LocalDate expectedTo;

    /** Why the shop cancelled, e.g. a delivery that failed. */
    @Column(name = "cancel_reason", length = 200)
    private String cancelReason;

    public FulfillmentType resolvedFulfillmentType() {
        if (fulfillmentType != null) return fulfillmentType;
        String address = shippingAddress == null ? "" : shippingAddress.toLowerCase(java.util.Locale.ROOT);
        return address.startsWith("nhận tại quầy") || address.startsWith("nhận tại sân")
                ? FulfillmentType.ON_SITE : FulfillmentType.DELIVERY;
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) {
            status = OrderStatus.PENDING;
        }
        if (quantity == null || quantity < 1) {
            quantity = 1;
        }
        if (fulfillmentType == null) fulfillmentType = FulfillmentType.DELIVERY;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
