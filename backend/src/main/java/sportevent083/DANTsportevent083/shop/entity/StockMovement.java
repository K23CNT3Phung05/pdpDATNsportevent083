package sportevent083.DANTsportevent083.shop.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * One stock slip line of a product: goods received (IN), taken out (OUT), counted (ADJUST),
 * sold (SALE) or put back after a cancelled order (RETURN). Written by {@link ProductStockListener}.
 */
@Entity
@Table(name = "stock_movements", indexes = @Index(name = "idx_stock_movements_product", columnList = "product_id"))
@Getter
@Setter
@NoArgsConstructor
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "owner_id")
    private Long ownerId;

    @Column(name = "type", nullable = false, length = 20)
    private String type;

    /** Signed change: positive adds to stock, negative removes. */
    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "balance_after", nullable = false)
    private Integer balanceAfter;

    @Column(name = "note", length = 200)
    private String note;

    @Column(name = "actor_name", length = 120)
    private String actorName;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
