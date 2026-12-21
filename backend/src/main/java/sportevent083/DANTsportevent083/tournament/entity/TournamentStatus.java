package sportevent083.DANTsportevent083.tournament.entity;

// CN: Trạng thái giải: chờ duyệt, mở đăng ký, sắp diễn ra, đang diễn ra, kết thúc, hủy, bị từ chối
public enum TournamentStatus {
    PENDING,    // Chờ Admin duyệt giải đấu
    APPROVED,   // Đã duyệt
    OPEN,       // Đang mở đăng ký
    UPCOMING,   // Sắp diễn ra
    ONGOING,    // Giải đấu đang diễn ra
    COMPLETED,  // Giải đấu đã kết thúc
    CANCELLED,  // Đã hủy
    REJECTED    // Bị từ chối duyệt
}
