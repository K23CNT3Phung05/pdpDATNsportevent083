package sportevent083.DANTsportevent083.shop.entity;

// CN: Trạng thái đơn: chờ xử lý, sẵn sàng tại quầy, đang giao, hoàn tất, đã hủy
public enum OrderStatus {
    PENDING,    // Chờ xử lý
    READY_FOR_PICKUP, // Đã chuẩn bị, khách có thể nhận tại sân
    SHIPPING,   // Đang giao hàng
    COMPLETED,  // Đã giao thành công
    CANCELLED   // Đã hủy
}
