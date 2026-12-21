package sportevent083.DANTsportevent083.shop.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import sportevent083.DANTsportevent083.shop.entity.Order;

import java.util.List;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByUserId(Long userId);
    boolean existsByOrderCode(String orderCode);
    List<Order> findByBookingId(Long bookingId);
    /** Counter orders brought to the court of this booking. */
    List<Order> findByServedBookingId(Long servedBookingId);
}
