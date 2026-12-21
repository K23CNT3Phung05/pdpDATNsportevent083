package sportevent083.DANTsportevent083.shop.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.shop.entity.Product;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
    java.util.List<Product> findByOwnerIdAndActiveTrue(Long ownerId);
    java.util.List<Product> findByVenueId(Long venueId);
    boolean existsByNameIgnoreCase(String name);
    java.util.Optional<Product> findByNameIgnoreCase(String name);

    /** Reads the item with a row lock, so two orders for the last units cannot both pass the stock check. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select p from Product p where p.id = :id")
    java.util.Optional<Product> lockById(@org.springframework.data.repository.query.Param("id") Long id);
}
