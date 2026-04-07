package com.Javadine.config;

import com.Javadine.security.JwtAuthFilter;
import org.springframework.boot.autoconfigure.security.servlet.PathRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configuration.WebSecurityCustomizer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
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

    /**
     * Ignore static resources so Spring Security filter chain (and your
     * JwtAuthFilter)
     * won't run for JS/CSS/images/etc.
     */
    @Bean
    public WebSecurityCustomizer webSecurityCustomizer() {
        return (web) -> {
            // Ignore Spring Boot's common static locations first (internally expanded)
            web.ignoring().requestMatchers(PathRequest.toStaticResources().atCommonLocations());

            // Also ignore other patterns via AntPathRequestMatcher instances (avoids
            // type-mix compile errors)
            web.ignoring().requestMatchers(
                    new AntPathRequestMatcher("/assets/**"),
                    new AntPathRequestMatcher("/img/**"),
                    new AntPathRequestMatcher("/vendor/**"),
                    new AntPathRequestMatcher("/images/**"),
                    new AntPathRequestMatcher("/**/*.js"),
                    new AntPathRequestMatcher("/**/*.css"),
                    new AntPathRequestMatcher("/**/*.png"),
                    new AntPathRequestMatcher("/**/*.jpg"),
                    new AntPathRequestMatcher("/**/*.jpeg"),
                    new AntPathRequestMatcher("/**/*.svg"),
                    new AntPathRequestMatcher("/favicon.ico"));
        };
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                // enable CORS and disable CSRF
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())

                // Enable OAuth2 Login
                .oauth2Login(oauth2 -> oauth2
                        .successHandler(oAuth2LoginSuccessHandler)
                )

                // JWT is stateless - IF_REQUIRED allows standard session to be used temporarily in the OAuth2 flow
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))

                // authorization rules for non-ignored requests
                .authorizeHttpRequests(auth -> auth
                        // allow public HTML pages and scripts
                        .requestMatchers(
                                "/", "/favicon.ico", "/javadine-logo.png", "/feedback.html", "/forgot-password.html",
                                "/index.html", "/auth.html", "/cart.html", "/menu.html", "/checkout.html",
                                "/order-details.html", "/contact.html", "/orders.html", "/my-bookings.html",
                                "/careers.html", "/landing.html", "/about.html",
                                "/owner.html", "/owner-menu.html", "/owner-orders.html", "/owner-feedback.html",
                                "/kitchen.html", "/waiter.html", "/*.js")
                        .permitAll()

                        .requestMatchers("/reset-password").permitAll()

                        // public auth endpoints
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/chat/**").permitAll()
                        .requestMatchers("/api/jobs").permitAll()
                        .requestMatchers("/api/jobs/apply").permitAll()
                        .requestMatchers("/api/dine-in/**").permitAll()

                        // allow public GETs for menu API
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/menu/**").permitAll()
                        .requestMatchers("/api/seat-bookings/**").authenticated()

                        // everything else requires auth
                        .anyRequest().authenticated());

        // add jwt filter; it will NOT be invoked for requests matched by web.ignoring()
        http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public org.springframework.web.cors.CorsConfigurationSource corsConfigurationSource() {
        var config = new org.springframework.web.cors.CorsConfiguration();
        config.setAllowedOriginPatterns(java.util.List.of("*")); // For development/college project, allow all. Harder for production.
        config.setAllowedMethods(java.util.List.of("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        config.setAllowedHeaders(java.util.List.of("*"));
        config.setAllowCredentials(true);
        var source = new org.springframework.web.cors.UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
