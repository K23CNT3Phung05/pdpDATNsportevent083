package sportevent083.DANTsportevent083.booking.entity;

public enum BookingStatus {
    PENDING,    // Chờ xác nhận / thanh toán
    CONFIRMED,  // Đã xác nhận đặt sân thành công
    CANCELLED,  // Đã hủy lịch
    COMPLETED   // Đã hoàn thành sử dụng sân
}