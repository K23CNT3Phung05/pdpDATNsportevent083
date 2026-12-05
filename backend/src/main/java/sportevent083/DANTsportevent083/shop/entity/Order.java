package sportevent083.DANTsportevent083.shop.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import sportevent083.DANTsportevent083.payment.entity.PaymentMethod;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;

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
