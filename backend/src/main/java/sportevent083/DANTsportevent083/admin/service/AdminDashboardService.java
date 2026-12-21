package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.dto.DashboardStatsDTO;
import sportevent083.DANTsportevent083.admin.repository.AdminRepository;
import sportevent083.DANTsportevent083.booking.entity.Booking;
import sportevent083.DANTsportevent083.booking.entity.BookingStatus;
import sportevent083.DANTsportevent083.booking.repository.BookingRepository;
import sportevent083.DANTsportevent083.news.repository.NewsRepository;
import sportevent083.DANTsportevent083.shop.entity.Order;
import sportevent083.DANTsportevent083.shop.entity.OrderStatus;
import sportevent083.DANTsportevent083.payment.entity.PaymentStatus;
import sportevent083.DANTsportevent083.shop.repository.OrderRepository;
import sportevent083.DANTsportevent083.shop.repository.ProductRepository;
import sportevent083.DANTsportevent083.tournament.entity.TournamentStatus;
import sportevent083.DANTsportevent083.tournament.repository.TournamentRepository;
import sportevent083.DANTsportevent083.venue.entity.VenueStatus;
import sportevent083.DANTsportevent083.venue.repository.VenueRepository;

// CN: Tính số liệu tổng quan cho admin (người dùng, sân, lịch đặt, doanh thu)
@Service
public class AdminDashboardService {

    private final AdminRepository adminRepository;
    private final VenueRepository venueRepository;
    private final TournamentRepository tournamentRepository;
    private final BookingRepository bookingRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final NewsRepository newsRepository;

    public AdminDashboardService(
            AdminRepository adminRepository,
            VenueRepository venueRepository,
            TournamentRepository tournamentRepository,
            BookingRepository bookingRepository,
            OrderRepository orderRepository,
            ProductRepository productRepository,
            NewsRepository newsRepository) {
        this.adminRepository = adminRepository;
        this.venueRepository = venueRepository;
        this.tournamentRepository = tournamentRepository;
        this.bookingRepository = bookingRepository;
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.newsRepository = newsRepository;
    }

    public DashboardStatsDTO getSystemStats() {
        long totalUsers = adminRepository.count();
        long totalVenues = venueRepository.findByStatus(VenueStatus.APPROVED).size();
        long pendingVenues = venueRepository.findByStatus(VenueStatus.PENDING).size();
        long totalTournaments = tournamentRepository.count();
        long pendingTournaments = tournamentRepository.findByStatus(TournamentStatus.PENDING).size();
        long totalBookings = bookingRepository.count();
        long totalOrders = orderRepository.count();

        double bookingRevenue = bookingRepository.findAll().stream()
                .filter(b -> b.getStatus() != BookingStatus.CANCELLED)
                .filter(b -> b.getPaymentStatus() == PaymentStatus.SUCCESS)
                .mapToDouble(Booking::getTotalPrice)
                .sum();
        double orderRevenue = orderRepository.findAll().stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
                .filter(o -> o.getBookingId() == null)
                .filter(o -> o.getPaymentStatus() == PaymentStatus.SUCCESS)
                .mapToDouble(Order::getTotalAmount)
                .sum();

        return new DashboardStatsDTO(
                totalUsers,
                totalVenues,
                pendingVenues,
                totalTournaments,
                pendingTournaments,
                totalBookings,
                totalOrders,
                bookingRevenue + orderRevenue,
                productRepository.findAll().stream().filter(product -> product.isActive()).count(),
                newsRepository.count()
        );
    }
}
