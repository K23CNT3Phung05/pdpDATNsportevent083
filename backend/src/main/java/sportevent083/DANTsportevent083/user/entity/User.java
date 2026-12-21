package sportevent083.DANTsportevent083.user.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "users",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_users_email",
                        columnNames = "email"
                ),
                @UniqueConstraint(
                        name = "uk_users_phone",
                        columnNames = "phone"
                )
        }
)
// CN: Bảng người dùng: thông tin, vai trò, trạng thái, tài khoản ngân hàng
@Getter
@Setter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, length = 150)
    private String email;

    @Column(length = 20)
    private String phone;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserRole role = UserRole.CUSTOMER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserStatus status = UserStatus.PENDING;

    @Column(name = "business_name", length = 150)
    private String businessName;

    @Column(name = "business_address", length = 255)
    private String businessAddress;

    /* Bank account the owner receives deposits on; shown to a customer only inside that customer's own booking. */
    @Column(name = "bank_bin", length = 10)
    private String bankBin;

    @Column(name = "bank_account_no", length = 30)
    private String bankAccountNo;

    @Column(name = "bank_account_name", length = 100)
    private String bankAccountName;

    /** Google account id ("sub") once the user has signed in with Google. */
    @Column(name = "google_id", length = 64)
    private String googleId;

    @Column(name = "owner_verification_note", length = 500)
    private String ownerVerificationNote;

    @Enumerated(EnumType.STRING)
    @Column(name = "owner_verification_status", length = 24)
    private OwnerVerificationStatus ownerVerificationStatus = OwnerVerificationStatus.NOT_SUBMITTED;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();

        createdAt = now;
        updatedAt = now;

        if (role == null) {
            role = UserRole.CUSTOMER;
        }

        if (status == null) {
            status = UserStatus.PENDING;
        }
        if (ownerVerificationStatus == null) {
            ownerVerificationStatus = OwnerVerificationStatus.NOT_SUBMITTED;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
