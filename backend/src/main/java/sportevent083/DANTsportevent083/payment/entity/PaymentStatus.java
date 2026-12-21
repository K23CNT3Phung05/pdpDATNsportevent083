package sportevent083.DANTsportevent083.payment.entity;

// CN: Trạng thái thanh toán: chờ, thành công, lỗi, đã hoàn tiền
public enum PaymentStatus {
    PENDING,   // Đang chờ thanh toán
    SUCCESS,   // Thanh toán thành công
    FAILED,    // Thanh toán thất bại
    REFUNDED   // Đã hoàn tiền
}