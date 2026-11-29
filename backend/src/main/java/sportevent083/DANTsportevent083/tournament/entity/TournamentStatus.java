package sportevent083.DANTsportevent083.tournament.entity;

public enum TournamentStatus {
    PENDING,    // Chờ Admin duyệt giải đấu
    APPROVED,   // Đã duyệt, mở cổng đăng ký
    ONGOING,    // Giải đấu đang diễn ra
    COMPLETED,  // Giải đấu đã kết thúc
    CANCELLED   // Đã hủy
}