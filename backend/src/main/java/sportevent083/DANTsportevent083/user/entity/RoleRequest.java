package sportevent083.DANTsportevent083.user.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A customer's request to become a venue owner or tournament organizer.
 * Every account registers as CUSTOMER; only an admin can grant OWNER/ORGANIZER by approving a request.
 */
@Entity
@Table(name = "role_requests", indexes = @Index(name = "idx_role_request_user", columnList = "user_id"))
@Getter
@Setter
@NoArgsConstructor
public class RoleRequest {

    public enum Status { PENDING, APPROVED, REJECTED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "requested_role", nullable = false, length = 20)
    private UserRole requestedRole;

    @Column(name = "organization_name", length = 150)
    private String organizationName;

    @Column(name = "organization_address", length = 255)
    private String organizationAddress;

    @Column(name = "contact_phone", length = 20)
    private String contactPhone;

    @Column(length = 1000)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.PENDING;

    @Column(name = "admin_note", length = 500)
    private String adminNote;

    @Column(name = "reviewed_by")
    private Long reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (status == null) status = Status.PENDING;
    }
}
