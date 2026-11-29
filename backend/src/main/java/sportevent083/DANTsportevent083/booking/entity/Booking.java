package sportevent083.DANTsportevent083.booking.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "bookings")
@Getter
@Setter
@NoArgsConstructor
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId; // ID khách hàng đặt sân

    @Column(name = "venue_id", nullable = false)
    private Long venueId; // ID cơ sở sân được đặt

    @Column(name = "booking_date", nullable = false)
    private LocalDate bookingDate; // Ngày đặt sân

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime; // Giờ bắt đầu

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime; // Giờ kết thúc

    @Column(name = "total_price", nullable = false)
    private Double totalPrice; // Tổng tiền thanh toán (VNĐ)

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) {
            status = BookingStatus.PENDING;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}