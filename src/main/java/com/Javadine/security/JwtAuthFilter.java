package com.Javadine.security;

import com.Javadine.repository.UserRepository;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final UserRepository userRepo;

    public JwtAuthFilter(JwtUtil jwtUtil, UserRepository userRepo) {
        this.jwtUtil = jwtUtil;
        this.userRepo = userRepo;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, jakarta.servlet.ServletException {

        final String authHeader = req.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            chain.doFilter(req, res);
            return;
        }

        final String token = authHeader.substring(7);
        if (!jwtUtil.validateToken(token)) {
            chain.doFilter(req, res);
            return;
        }

        String email = jwtUtil.extractSubject(token);
        Optional<com.Javadine.model.User> optUser = userRepo.findByEmail(email);
        if (optUser.isPresent() && optUser.get().isEmailVerified() && jwtUtil.current(token, optUser.get().getPassword())) {
            com.Javadine.model.User user = optUser.get();
            // Normalize role string (uppercase + trim) before building granted authority
            String role = user.getRole() == null ? "USER" : user.getRole().toUpperCase().trim();
            var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role.replaceFirst("^ROLE_", "")));
            var auth = new UsernamePasswordAuthenticationToken(user.getEmail(), null, authorities);
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        chain.doFilter(req, res);
    }
}
