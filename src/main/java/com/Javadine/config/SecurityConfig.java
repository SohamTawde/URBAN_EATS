package com.Javadine.config;

import com.Javadine.security.JwtAuthFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import com.Javadine.security.OAuth2LoginSuccessHandler;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler;

    public SecurityConfig(JwtAuthFilter jwtAuthFilter, OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.oAuth2LoginSuccessHandler = oAuth2LoginSuccessHandler;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http,
            ObjectProvider<ClientRegistrationRepository> clients) throws Exception {
        if (clients.getIfAvailable() != null) {
            http.oauth2Login(oauth2 -> oauth2.successHandler(oAuth2LoginSuccessHandler));
        }
        http
                // enable CORS and disable CSRF
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())

                // API access always requires a fresh bearer authentication.
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // authorization rules for non-ignored requests
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                        .requestMatchers("/assets/**", "/img/**", "/vendor/**", "/images/**", "/*.css", "/*.png", "/*.svg", "/*.jpg", "/*.jpeg").permitAll()
                        .requestMatchers(
                                "/", "/favicon.ico", "/javadine-logo.png", "/feedback.html", "/forgot-password.html",
                                "/index.html", "/auth.html", "/cart.html", "/menu.html", "/checkout.html",
                                "/profile.html", "/order-details.html", "/contact.html", "/orders.html", "/my-bookings.html",
                                "/careers.html", "/landing.html", "/about.html", "/book-table.html",
                                "/owner.html", "/owner-menu.html", "/owner-orders.html", "/owner-feedback.html",
                                "/kitchen.html", "/waiter.html", "/*.js")
                        .permitAll()

                        .requestMatchers("/reset-password").permitAll()

                        // public auth endpoints
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/chat/**").permitAll()
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/jobs").permitAll()
                        .requestMatchers("/api/jobs/apply").permitAll()
                        .requestMatchers("/api/dine-in/**").hasAnyRole("WAITER","OWNER")
                        .requestMatchers("/api/admin/**", "/api/owner/**").hasRole("OWNER")

                        // allow public GETs for menu API
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/menu/**").permitAll()
                        .requestMatchers("/api/seat-bookings/**").authenticated()

                        // everything else requires auth
                        .anyRequest().authenticated());

        http.addFilterBefore(new ApiGuard(), UsernamePasswordAuthenticationFilter.class);
        http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public org.springframework.web.cors.CorsConfigurationSource corsConfigurationSource() {
        var config = new org.springframework.web.cors.CorsConfiguration();
        String origin = System.getenv("URBAN_WEB_ORIGIN");
        if (origin != null && origin.matches("https?://[a-zA-Z0-9.-]+(:[0-9]+)?"))
            config.setAllowedOrigins(java.util.List.of(origin));
        config.setAllowedMethods(java.util.List.of("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        config.setAllowedHeaders(java.util.List.of("*"));
        config.setAllowCredentials(true);
        var source = new org.springframework.web.cors.UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
