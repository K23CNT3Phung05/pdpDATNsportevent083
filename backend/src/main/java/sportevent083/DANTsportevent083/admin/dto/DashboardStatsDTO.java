package sportevent083.DANTsportevent083.admin.dto;

public class DashboardStatsDTO {
    private long totalUsers;
    private long totalVenues;
    private long pendingVenues;
    private long totalTournaments;

    public DashboardStatsDTO() {}

    public DashboardStatsDTO(long totalUsers, long totalVenues, long pendingVenues, long totalTournaments) {
        this.totalUsers = totalUsers;
        this.totalVenues = totalVenues;
        this.pendingVenues = pendingVenues;
        this.totalTournaments = totalTournaments;
    }

    public long getTotalUsers() { return totalUsers; }
    public void setTotalUsers(long totalUsers) { this.totalUsers = totalUsers; }

    public long getTotalVenues() { return totalVenues; }
    public void setTotalVenues(long totalVenues) { this.totalVenues = totalVenues; }

    public long getPendingVenues() { return pendingVenues; }
    public void setPendingVenues(long pendingVenues) { this.pendingVenues = pendingVenues; }

    public long getTotalTournaments() { return totalTournaments; }
    public void setTotalTournaments(long totalTournaments) { this.totalTournaments = totalTournaments; }
}