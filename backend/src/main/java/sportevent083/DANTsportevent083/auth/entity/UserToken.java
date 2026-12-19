package sportevent083.DANTsportevent083.auth.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Login session token (row of user_tokens with purpose LOGIN). */
@Entity
@DiscriminatorValue("LOGIN")
@Getter
@Setter
@NoArgsConstructor
public class UserToken extends AuthToken {

    @Column(unique = true, length = 255)
    private String token;

    @Column(name = "is_revoked")
    private Boolean isRevoked = false;
}
