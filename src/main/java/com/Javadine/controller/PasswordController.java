package com.Javadine.controller;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import com.Javadine.service.EmailService;
import com.Javadine.service.PasswordResetService;
import com.Javadine.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class PasswordController {

    private final UserRepository userRepo;
    private final PasswordResetService resetService;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final UserService userService;

    public PasswordController(UserRepository userRepo,
                              PasswordResetService resetService,
                              EmailService emailService,
                              PasswordEncoder passwordEncoder,
                              UserService userService) {
        this.userRepo = userRepo;
        this.resetService = resetService;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
        this.userService = userService;
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        userRepo.findByEmail(email).ifPresent(user -> {
            var token = resetService.createTokenForUser(user.getId());
            String resetLink = buildResetLink(token.getToken());
            emailService.sendPasswordResetEmail(email, resetLink);
        });
        // Generic message (do NOT reveal whether email exists)
        return ResponseEntity.ok(Map.of("message", "If that email exists, a reset link has been sent."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String token = body.get("token");
        String newPassword = body.get("password");
        if (newPassword==null || newPassword.length()<8 || newPassword.getBytes(StandardCharsets.UTF_8).length>72)
            return ResponseEntity.badRequest().body(Map.of("error","Use at least 8 characters and at most 72 bytes."));
        String userId = resetService.consumeToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Invalid or expired token"));
        }

        // update password via UserService (keeps single place for hashing)
        userService.updatePassword(userId, newPassword);


        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }

    @GetMapping("/validate-reset-token")
    public ResponseEntity<?> validateToken(@RequestParam String token) {
        boolean ok = resetService.validateToken(token);
        return ResponseEntity.ok(Map.of("valid", ok));
    }

    @org.springframework.beans.factory.annotation.Value("${server.port}")
    private int port;
    private String buildResetLink(String token) {
        // Frontend path: matches your static files (adjust domain if frontend hosted separately)
        String encoded = URLEncoder.encode(token, StandardCharsets.UTF_8);
        String origin = System.getenv("URBAN_WEB_ORIGIN");
        if (origin == null || origin.isBlank()) origin="http://127.0.0.1:" + port;
        return origin.replaceFirst("/$", "") + "/forgot-password.html?token=" + encoded;
    }
}
