package sportevent083.DANTsportevent083.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

/**
 * Small fixes Hibernate's ddl-auto=update cannot make on an existing MySQL database: it adds new columns but never
 * relaxes NOT NULL. Each patch checks information_schema first, so it runs once and is a no-op afterwards.
 */
@Component
@Order(0)
public class SchemaPatcher implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaPatcher.class);

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;

    public SchemaPatcher(DataSource dataSource) {
        this.dataSource = dataSource;
        this.jdbc = new JdbcTemplate(dataSource);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!isMySql()) return;
        // Pickup games can now be opened before a court is booked ("cáp kèo trước").
        makeNullable("pickup_games", "booking_id", "BIGINT");
        makeNullable("pickup_games", "venue_id", "BIGINT");
    }

    private boolean isMySql() {
        try (Connection c = dataSource.getConnection()) {
            String name = c.getMetaData().getDatabaseProductName();
            return name != null && (name.toLowerCase().contains("mysql") || name.toLowerCase().contains("mariadb"));
        } catch (Exception e) {
            return false;
        }
    }

    private void makeNullable(String table, String column, String type) {
        try {
            String nullable = jdbc.query(
                    "SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    rs -> rs.next() ? rs.getString(1) : null, table, column);
            if (nullable == null || "YES".equalsIgnoreCase(nullable)) return;
            jdbc.execute("ALTER TABLE " + table + " MODIFY " + column + " " + type + " NULL");
            log.info("SchemaPatcher: {}.{} cho phép NULL", table, column);
        } catch (Exception e) {
            log.warn("SchemaPatcher: không sửa được {}.{}: {}", table, column, e.getMessage());
        }
    }
}
