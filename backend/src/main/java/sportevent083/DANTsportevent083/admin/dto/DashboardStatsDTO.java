package sportevent083.DANTsportevent083.admin.dto;

public class DashboardStatsDTO {
    private long totalUsers;
    private long totalVenues;
    private long pendingVenues;
    private long totalTournaments;
    private long pendingTournaments;
    private long totalBookings;
    private long totalOrders;
    private double totalRevenue;
    private long totalProducts;
    private long totalNews;

    public DashboardStatsDTO() {}

    public DashboardStatsDTO(long totalUsers, long totalVenues, long pendingVenues, long totalTournaments) {
        this.totalUsers = totalUsers;
        this.totalVenues = totalVenues;
        this.pendingVenues = pendingVenues;
        this.totalTournaments = totalTournaments;
    }

    public DashboardStatsDTO(
            long totalUsers,
            long totalVenues,
            long pendingVenues,
            long totalTournaments,
            long pendingTournaments,
            long totalBookings,
            long totalOrders,
            double totalRevenue,
            long totalProducts,
            long totalNews) {
        this.totalUsers = totalUsers;
        this.totalVenues = totalVenues;
        this.pendingVenues = pendingVenues;
        this.totalTournaments = totalTournaments;
        this.pendingTournaments = pendingTournaments;
        this.totalBookings = totalBookings;
        this.totalOrders = totalOrders;
        this.totalRevenue = totalRevenue;
        this.totalProducts = totalProducts;
        this.totalNews = totalNews;
    }

    public long getTotalUsers() { return totalUsers; }
    public void setTotalUsers(long totalUsers) { this.totalUsers = totalUsers; }

    public long getTotalVenues() { return totalVenues; }
    public void setTotalVenues(long totalVenues) { this.totalVenues = totalVenues; }

    public long getPendingVenues() { return pendingVenues; }
    public void setPendingVenues(long pendingVenues) { this.pendingVenues = pendingVenues; }

    public long getTotalTournaments() { return totalTournaments; }
    public void setTotalTournaments(long totalTournaments) { this.totalTournaments = totalTournaments; }

    public long getPendingTournaments() { return pendingTournaments; }
    public void setPendingTournaments(long pendingTournaments) { this.pendingTournaments = pendingTournaments; }

    public long getTotalBookings() { return totalBookings; }
    public void setTotalBookings(long totalBookings) { this.totalBookings = totalBookings; }

    public long getTotalOrders() { return totalOrders; }
    public void setTotalOrders(long totalOrders) { this.totalOrders = totalOrders; }

    public double getTotalRevenue() { return totalRevenue; }
    public void setTotalRevenue(double totalRevenue) { this.totalRevenue = totalRevenue; }

    public long getTotalProducts() { return totalProducts; }
    public void setTotalProducts(long totalProducts) { this.totalProducts = totalProducts; }

    public long getTotalNews() { return totalNews; }
    public void setTotalNews(long totalNews) { this.totalNews = totalNews; }
}
