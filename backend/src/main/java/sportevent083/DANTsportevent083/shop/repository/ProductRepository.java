package sportevent083.DANTsportevent083.shop.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.shop.entity.Product;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
}