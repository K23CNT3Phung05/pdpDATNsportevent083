package sportevent083.DANTsportevent083.shop.entity;

public enum OrderStatus {
    PENDING,    // Chờ xử lý
    READY_FOR_PICKUP, // Đã chuẩn bị, khách có thể nhận tại sân
    SHIPPING,   // Đang giao hàng
    COMPLETED,  // Đã giao thành công
    CANCELLED   // Đã hủy
}
