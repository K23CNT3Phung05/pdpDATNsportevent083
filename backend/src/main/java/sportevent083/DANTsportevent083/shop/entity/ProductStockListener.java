package sportevent083.DANTsportevent083.shop.entity;

import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.PostUpdate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

/**
 * Records a stock slip line ({@link StockMovement}) every time a product's stock changes, wherever it changes:
 * a slip entered by the owner (type set on the product before saving), an order (SALE) or a cancelled order (RETURN).
 * Inserted with JDBC in the same transaction, so a rolled back sale leaves no line.
 */
@Component
public class ProductStockListener {

    private static JdbcTemplate jdbc;

    public ProductStockListener() { }

    @org.springframework.beans.factory.annotation.Autowired
    void init(JdbcTemplate jdbcTemplate) { jdbc = jdbcTemplate; }

    @PostLoad
    void loaded(Product p) { p.setStockSnapshot(p.getStockQuantity()); }

    @PostPersist
    void created(Product p) {
        int qty = p.getStockQuantity() == null ? 0 : p.getStockQuantity();
        if (qty > 0) write(p, "IN", qty, p.getStockNote() != null ? p.getStockNote() : "Tồn đầu khi tạo mặt hàng");
        reset(p);
    }

    @PostUpdate
    void updated(Product p) {
        int before = p.getStockSnapshot() == null ? 0 : p.getStockSnapshot();
        int now = p.getStockQuantity() == null ? 0 : p.getStockQuantity();
        if (!Objects.equals(before, now)) {
            String type = p.getStockReason() != null ? p.getStockReason() : (now < before ? "SALE" : "RETURN");
            String note = p.getStockNote() != null ? p.getStockNote()
                    : "SALE".equals(type) ? "Bán qua đơn hàng" : "RETURN".equals(type) ? "Hoàn kho do hủy đơn" : null;
            write(p, type, now - before, note);
        }
        reset(p);
    }

    private static void reset(Product p) {
        p.setStockSnapshot(p.getStockQuantity());
        p.setStockReason(null);
        p.setStockNote(null);
    }

    private static void write(Product p, String type, int change, String note) {
        if (jdbc == null || p.getId() == null) return;
        String name = "Hệ thống";
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getName() != null && auth.getName().contains("@")) {
            List<String> names = jdbc.queryForList("select full_name from users where lower(email) = lower(?)", String.class, auth.getName());
            name = names.isEmpty() ? auth.getName() : names.get(0);
        }
        if (note != null && note.length() > 200) note = note.substring(0, 200);
        jdbc.update("insert into stock_movements (product_id, owner_id, type, quantity, balance_after, note, actor_name, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)",
                p.getId(), p.getOwnerId(), type, change, p.getStockQuantity() == null ? 0 : p.getStockQuantity(), note,
                name.length() > 120 ? name.substring(0, 120) : name, Timestamp.valueOf(LocalDateTime.now()));
    }
}
