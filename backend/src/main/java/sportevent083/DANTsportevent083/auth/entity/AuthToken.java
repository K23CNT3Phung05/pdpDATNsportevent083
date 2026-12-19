package sportevent083.DANTsportevent083.auth.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Every token issued to a user lives in one table, user_tokens; the purpose column tells them apart:
 * LOGIN (session token, {@link UserToken}) or PASSWORD_RESET (one-time code, {@link PasswordResetToken}).
 */
@Entity
@Table(name = "user_tokens", indexes = @Index(name = "idx_user_tokens_user", columnList = "user_id"))
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "purpose", length = 20)
@Getter
@Setter
@NoArgsConstructor
public abstract class AuthToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
