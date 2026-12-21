package sportevent083.DANTsportevent083.payment.entity;

// CN: Hình thức thanh toán: tiền mặt, chuyển khoản, VNPay, MoMo
public enum PaymentMethod {
    CASH,          // Tiền mặt khi tới sân
    VNPAY,         // Cổng thanh toán VNPay
    MOMO,          // Ví điện tử MoMo
    BANK_TRANSFER  // Chuyển khoản ngân hàng trực tiếp
}