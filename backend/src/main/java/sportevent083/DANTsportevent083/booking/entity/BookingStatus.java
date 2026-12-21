package sportevent083.DANTsportevent083.booking.entity;

// CN: Trạng thái lịch đặt: chờ xác nhận, đã xác nhận, hoàn tất, đã hủy
public enum BookingStatus {
    PENDING,    // Chờ xác nhận / thanh toán
    CONFIRMED,  // Đã xác nhận đặt sân thành công
    CANCELLED,  // Đã hủy lịch
    COMPLETED   // Đã hoàn thành sử dụng sân
}