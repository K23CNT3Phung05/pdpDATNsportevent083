package sportevent083.DANTsportevent083.admin.dto;

public class ApprovalRequestDTO {
    private String status; // APPROVED hoặc REJECTED
    private String reason; // Lý do nếu từ chối

    public ApprovalRequestDTO() {}

    public ApprovalRequestDTO(String status, String reason) {
        this.status = status;
        this.reason = reason;
    }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}