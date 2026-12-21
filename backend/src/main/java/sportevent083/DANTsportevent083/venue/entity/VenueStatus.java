package sportevent083.DANTsportevent083.venue.entity;

// CN: Trạng thái duyệt sân: chờ duyệt, đã duyệt, bị từ chối
public enum VenueStatus {
    PENDING,  // Đang chờ Admin/Staff kiểm duyệt
    APPROVED, // Đã được duyệt, hiển thị công khai cho khách đặt
    REJECTED  // Bị từ chối
}