package sportevent083.DANTsportevent083.shop.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

// CN: Bảng mặt hàng của shop từng sân: giá, tồn kho, ảnh, cách nhận
@Entity
@Table(name = "products")
@EntityListeners(ProductStockListener.class)
@Getter
@Setter
@NoArgsConstructor
public class Product {

    /** Stock as last read or written, to log the change. Not stored. */
    @Transient
    private transient Integer stockSnapshot;

    /** Slip type for the next stock change (IN, OUT, ADJUST); empty means a sale or a return. Not stored. */
    @Transient
    private transient String stockReason;

    /** Note for the next stock change. Not stored. */
    @Transient
    private transient String stockNote;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 80)
    private String category = "Dụng cụ thể thao";

    @Column(length = 80)
    private String brand = "SportEvent";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private Double price;

    @Column(name = "stock_quantity", nullable = false)
    private Integer stockQuantity;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    // Null ownerId denotes a catalog item managed by the platform.
    @Column(name = "owner_id")
    private Long ownerId;

    @Column(name = "venue_id")
    private Long venueId;

    @Enumerated(EnumType.STRING)
    @Column(name = "fulfillment_type", length = 20)
    private FulfillmentType fulfillmentType;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (category == null || category.isBlank()) category = "Dụng cụ thể thao";
        if (brand == null || brand.isBlank()) brand = "SportEvent";
        if (fulfillmentType == null) fulfillmentType = inferFulfillmentType(category);
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public FulfillmentType resolvedFulfillmentType() {
        return fulfillmentType != null ? fulfillmentType : inferFulfillmentType(category);
    }

    public static FulfillmentType inferFulfillmentType(String category) {
        String normalized = category == null ? "" : category.toLowerCase(java.util.Locale.ROOT);
        return normalized.contains("đồ ăn") || normalized.contains("nước") || normalized.contains("quầy")
                ? FulfillmentType.ON_SITE : FulfillmentType.DELIVERY;
    }
}
