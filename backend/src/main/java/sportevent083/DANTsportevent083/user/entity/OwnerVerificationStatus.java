package sportevent083.DANTsportevent083.user.entity;

// CN: Trạng thái xác minh chủ sân: chưa gửi, chờ duyệt, đã xác minh, bị từ chối
public enum OwnerVerificationStatus {
    NOT_SUBMITTED,
    PENDING,
    VERIFIED,
    REJECTED
}
