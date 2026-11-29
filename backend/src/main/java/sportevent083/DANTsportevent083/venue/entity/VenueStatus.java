package sportevent083.DANTsportevent083.venue.entity;

public enum VenueStatus {
    PENDING,  // Đang chờ Admin/Staff kiểm duyệt
    APPROVED, // Đã được duyệt, hiển thị công khai cho khách đặt
    REJECTED  // Bị từ chối
}