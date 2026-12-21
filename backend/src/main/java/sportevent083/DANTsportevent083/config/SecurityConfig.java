package sportevent083.DANTsportevent083.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import sportevent083.DANTsportevent083.common.dto.ApiResponse;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final TokenAuthenticationFilter tokenAuthenticationFilter;
    private final ObjectMapper objectMapper;

    public SecurityConfig(TokenAuthenticationFilter tokenAuthenticationFilter, ObjectMapper objectMapper) {
        this.tokenAuthenticationFilter = tokenAuthenticationFilter;
        this.objectMapper = objectMapper;
    }

    @Bean
    // CN: Phan quyen: API nao ai duoc goi (khach, chu san, ban to chuc, admin)
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> {})
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            response.setCharacterEncoding("UTF-8");
                            ApiResponse<Void> body = ApiResponse.error(401, "Bạn cần đăng nhập để thực hiện chức năng này.");
                            response.getWriter().write(objectMapper.writeValueAsString(body));
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            response.setCharacterEncoding("UTF-8");
                            ApiResponse<Void> body = ApiResponse.error(403, "Bạn không có quyền truy cập chức năng này.");
                            response.getWriter().write(objectMapper.writeValueAsString(body));
                        })
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/", "/error").permitAll()
                        // Static files and React routes: every GET outside /api serves the SPA; data stays protected under /api.
                        .requestMatchers(request -> HttpMethod.GET.matches(request.getMethod())
                                && !request.getRequestURI().startsWith("/api/")).permitAll()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/ai/chat", "/api/ai/status").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/payments/bank-webhook").permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/sports/**",
                                "/api/venues",
                                "/api/venues/{id:\\d+}",
                                "/api/reviews/venues/*",
                                "/api/bookings/venue/*/booked-slots",
                                "/api/pricing/**",
                                "/api/tournaments",
                                "/api/tournaments/{id:\\d+}",
                                "/api/tournaments/{id:\\d+}/standings",
                                "/api/matches/tournament/*",
                                "/api/shop/products/**",
                                "/api/news/**",
                                "/api/files/images/*",
                                "/api/public/site",
                                "/api/pickups",
                                "/api/pickups/{id:\\d+}",
                                "/api/pickups/levels",
                                "/api/payments/vnpay/status",
                                "/api/payments/vnpay/ipn",
                                "/api/payments/vnpay/return"
                        ).permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/bookings/*/deposit/**", "/api/bookings/*/refunded").hasRole("OWNER")
                        .requestMatchers("/api/uploads/**").hasAnyRole("OWNER", "ADMIN", "ORGANIZER")
                        .requestMatchers(HttpMethod.GET, "/api/tournaments/*/registrations")
                        .hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.GET, "/api/matches")
                        .hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.GET, "/api/teams")
                        .hasRole("ADMIN")
                        // Admins moderate through /api/admin/**; venue and tournament operations stay with their owners.
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/sports/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/sports/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/sports/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/news/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/news/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/news/**").hasRole("ADMIN")
                        .requestMatchers("/api/shop/owner/**", "/api/owner/**").hasRole("OWNER")
                        .requestMatchers("/api/organizer/**").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PUT, "/api/tournaments/*/awards").hasRole("ORGANIZER")
                        // Admin only moderates the shops: reminds an owner about an item or takes it down.
                        .requestMatchers(HttpMethod.POST, "/api/shop/products/*/warn").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/shop/products/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/shop/orders").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/venues/my-venues").hasRole("OWNER")
                        .requestMatchers(HttpMethod.POST, "/api/venues").hasRole("OWNER")
                        .requestMatchers(HttpMethod.PUT, "/api/venues/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.DELETE, "/api/venues/**").hasRole("OWNER")
                        .requestMatchers(HttpMethod.GET, "/api/bookings/owner-bookings").hasRole("OWNER")
                        .requestMatchers(HttpMethod.PUT, "/api/bookings/*/status").hasRole("OWNER")
                        .requestMatchers(HttpMethod.PATCH, "/api/bookings/*/status").hasRole("OWNER")
                        .requestMatchers(HttpMethod.GET, "/api/tournaments/my-tournaments").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.POST, "/api/tournaments").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PUT, "/api/tournaments/{id:\\d+}").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PUT, "/api/tournaments/registrations/*/status").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PATCH, "/api/tournaments/registrations/*/status").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PATCH, "/api/tournaments/registrations/*/payment-status").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.POST, "/api/matches/**").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.PUT, "/api/matches/**").hasRole("ORGANIZER")
                        .requestMatchers(HttpMethod.DELETE, "/api/matches/**").hasRole("ORGANIZER")
                        // Player actions belong to customer accounts; partners and admins run their own channels.
                        .requestMatchers(HttpMethod.POST, "/api/bookings", "/api/bookings/recurring", "/api/bookings/*/transfer-claim",
                                "/api/payments", "/api/payments/vnpay/create", "/api/tournaments/register", "/api/teams",
                                "/api/shop/orders", "/api/pickups", "/api/pickups/**", "/api/loyalty/redeem",
                                "/api/reviews/venues/*", "/api/favorites/*").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.PUT, "/api/teams/*", "/api/shop/orders/*/received", "/api/shop/orders/*/cancel", "/api/pickups/**").hasRole("CUSTOMER")
                        .requestMatchers(HttpMethod.DELETE, "/api/teams/*", "/api/favorites/*", "/api/tournaments/registrations/*").hasRole("CUSTOMER")
                        .anyRequest().authenticated()
                )
                .addFilterBefore(tokenAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable);

        return http.build();
    }

    @Bean
    // CN: Ma hoa mat khau bang BCrypt
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
