package com.Javadine.security;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;

    public OAuth2LoginSuccessHandler(UserRepository userRepository, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.jwtUtil = jwtUtil;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response, Authentication authentication) throws IOException, ServletException {
        DefaultOAuth2User oAuth2User = (DefaultOAuth2User) authentication.getPrincipal();
        
        String email = oAuth2User.getAttribute("email");
        if (email == null || !Boolean.TRUE.equals(oAuth2User.getAttribute("email_verified"))) {
            response.sendError(403);
            return;
        }
        String name = oAuth2User.getAttribute("name");
        
        // Find user or create a new one
        Optional<User> optionalUser = userRepository.findByEmail(email);
        User user;
        if (optionalUser.isEmpty()) {
            user = new User();
            user.setEmail(email);
            user.setName(name != null ? name : email);
            user.setRole("USER");
            user.setEmailVerified(true);
            user.setPassword(""); // Leave password empty for OAuth login
            userRepository.save(user);
        } else {
            user = optionalUser.get();
        }

        String role = user.getRole();
        String token = jwtUtil.generateToken(user.getEmail(), role, user.getPassword());

        String frontendUrl = "/auth.html?oauth_token=" + token 
                + "&name=" + URLEncoder.encode(user.getName() != null ? user.getName() : "", StandardCharsets.UTF_8) 
                + "&email=" + URLEncoder.encode(user.getEmail(), StandardCharsets.UTF_8) 
                + "&role=" + role;
        
        response.sendRedirect(frontendUrl);
    }
}
