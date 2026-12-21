package sportevent083.DANTsportevent083.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import sportevent083.DANTsportevent083.shop.entity.Product;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.venue.entity.Venue;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

import java.util.Comparator;
import java.util.List;

// CN: Chuyen do the thao cu (chua co chu) ve shop cua san dung mon - admin khong ban hang
/**
 * Every item is sold by the shop of one venue: football gear by a football venue, badminton gear by a badminton
 * venue, and so on. Items saved earlier without a seller are handed to the first approved venue of the same sport
 * (general items such as clothes or bottles go to the first football venue). Runs at start-up, changes nothing
 * once every item has a seller.
 */
@Component
@Order(100)
public class ShopOwnershipMigration implements CommandLineRunner {

    private final ProductRepository products;
    private final VenueRepository venues;

    public ShopOwnershipMigration(ProductRepository products, VenueRepository venues) {
        this.products = products;
        this.venues = venues;
    }

    @Override
    @Transactional
    public void run(String... args) {
        List<Product> orphans = products.findAll().stream().filter(p -> p.getOwnerId() == null).toList();
        if (orphans.isEmpty()) return;
        List<Venue> open = venues.findAll().stream()
                .filter(v -> v.isActive() && v.getStatus() == VenueStatus.APPROVED && v.getOwnerId() != null)
                .sorted(Comparator.comparing(Venue::getId)).toList();
        if (open.isEmpty()) return;
        for (Product p : orphans) {
            String cat = p.getCategory() == null ? "" : p.getCategory().trim();
            Venue shop = open.stream().filter(v -> cat.equalsIgnoreCase(v.getSportName())).findFirst()
                    .orElseGet(() -> open.stream().filter(v -> "Bóng đá".equalsIgnoreCase(v.getSportName())).findFirst().orElse(open.get(0)));
            p.setOwnerId(shop.getOwnerId());
            p.setVenueId(shop.getId());
            products.save(p);
        }
    }
}
