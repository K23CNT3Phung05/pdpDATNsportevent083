package sportevent083.DANTsportevent083.admin.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import sportevent083.DANTsportevent083.common.entity.ActivityLog;

/** An action of the administrator, stored in activity_logs with log_type ADMIN. */
@Entity
@DiscriminatorValue("ADMIN")
public class AdminLog extends ActivityLog {

    @Column(name = "actor_id")
    private Long adminId;

    public AdminLog() {}

    public AdminLog(Long adminId, String action, String description) {
        this.adminId = adminId;
        setAction(action);
        setDetail(description);
    }

    public Long getAdminId() { return adminId; }
    public void setAdminId(Long adminId) { this.adminId = adminId; }
    public String getDescription() { return getDetail(); }
    public void setDescription(String description) { setDetail(description); }

    @Override
    @JsonIgnore
    public String getDetail() { return super.getDetail(); }
}
