package sportevent083.DANTsportevent083.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import sportevent083.DANTsportevent083.auth.entity.UserToken;
import sportevent083.DANTsportevent083.auth.repository.UserTokenRepository;
import sportevent083.DANTsportevent083.user.entity.User;
import sportevent083.DANTsportevent083.user.entity.UserStatus;
import sportevent083.DANTsportevent083.user.repository.UserRepository;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Component
public class TokenAuthenticationFilter extends OncePerRequestFilter {

    private final UserTokenRepository userTokenRepository;
    private final UserRepository userRepository;

    public TokenAuthenticationFilter(UserTokenRepository userTokenRepository, UserRepository userRepository) {
        this.userTokenRepository = userTokenRepository;
        this.userRepository = userRepository;
    }

    @Override
    // CN: Doc token o header moi request de biet ai dang dang nhap
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        if (header != null && !header.isBlank()) {
            String tokenValue = header.startsWith("Bearer ")
                    ? header.substring(7).trim()
                    : header.trim();

            if (!tokenValue.isEmpty() && SecurityContextHolder.getContext().getAuthentication() == null) {
                Optional<UserToken> tokenOpt = userTokenRepository.findByTokenAndIsRevokedFalse(tokenValue);
                if (tokenOpt.isPresent()) {
                    UserToken userToken = tokenOpt.get();
                    if (userToken.getExpiresAt().isAfter(LocalDateTime.now())) {
                        Optional<User> userOpt = userRepository.findById(userToken.getUserId());
                        if (userOpt.isPresent() && userOpt.get().getStatus() == UserStatus.ACTIVE) {
                            User user = userOpt.get();
                            List<SimpleGrantedAuthority> authorities = List.of(
                                    new SimpleGrantedAuthority("ROLE_" + user.getRole().name())
                            );
                            UsernamePasswordAuthenticationToken authentication =
                                    new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities);
                            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                            SecurityContextHolder.getContext().setAuthentication(authentication);
                        }
                    }
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
