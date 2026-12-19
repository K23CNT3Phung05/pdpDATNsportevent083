package sportevent083.DANTsportevent083.auth.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One-time code used to reset a forgotten password (row of user_tokens with purpose PASSWORD_RESET). Only the hash of the code is stored. */
@Entity
@DiscriminatorValue("PASSWORD_RESET")
@Getter
@Setter
@NoArgsConstructor
public class PasswordResetToken extends AuthToken {

    @Column(name = "code_hash", length = 255)
    private String codeHash;

    @Column(name = "attempts")
    private Integer attempts = 0;

    @Column(name = "used")
    private Boolean used = false;

    public int getAttempts() {
        return attempts == null ? 0 : attempts;
    }

    public void setAttempts(int attempts) {
        this.attempts = attempts;
    }

    public boolean isUsed() {
        return Boolean.TRUE.equals(used);
    }

    public void setUsed(boolean used) {
        this.used = used;
    }
}
