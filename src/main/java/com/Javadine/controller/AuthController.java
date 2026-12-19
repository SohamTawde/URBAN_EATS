package com.Javadine.controller;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import com.Javadine.security.JwtUtil;
import com.Javadine.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.security.SecureRandom;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;

    public AuthController(
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            EmailService emailService) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
    }

    /* ---------------- OTP helper ---------------- */
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private String generateOtp() {
        return String.valueOf(100000 + SECURE_RANDOM.nextInt(900000));
    }

    /* ---------------- SIGNUP ---------------- */
    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody User user) {

        if (user.getEmail() == null || user.getEmail().length()>254 || !user.getEmail().matches("[^@ ]+@[^@ ]+[.][^@ ]+")
                || user.getPassword()==null || user.getPassword().length()<8 ||
                user.getPassword().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            return ResponseEntity.badRequest().body(Map.of("message","Check email and password (8–72 bytes)."));
        user.setId(null);
        user.setLoyaltyCoins(0);
        if (userRepo.findByEmail(user.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email already exists"));
        }

        user.setPassword(passwordEncoder.encode(user.getPassword()));
        // Force role to USER — never trust client-supplied role on signup
        user.setRole("USER");

        String otp = generateOtp();
        user.setEmailOtp(otp);
        user.setEmailOtpExpiry(Instant.now().plusSeconds(300)); // 5 minutes
        user.setEmailVerified(false);

        userRepo.insert(user);

        // Send OTP email — wrap in try-catch so a SMTP failure
        // does NOT roll back the saved user or return a 500 error.
        try {
            emailService.sendOtp(user.getEmail(), otp);
        } catch (Exception ex) {
            log.error("OTP delivery failed");
        }

        return ResponseEntity.ok(Map.of(
                "message", "OTP sent to email. Please verify.",
                "email", user.getEmail()));
    }

    /* ---------------- VERIFY OTP ---------------- */
    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        String otp = body.get("otp");

        Optional<User> opt = userRepo.findByEmail(email);
        if (opt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "User not found"));
        }

        User user = opt.get();

        if (user.isEmailVerified()) {
            return ResponseEntity.ok(Map.of("message", "Email already verified"));
        }

        if (user.getEmailOtpExpiry() == null ||
                Instant.now().isAfter(user.getEmailOtpExpiry())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "OTP expired"));
        }

        // Verify OTP matches
        if (otp == null || !otp.equals(user.getEmailOtp())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Invalid OTP"));
        }

        user.setEmailVerified(true);
        user.setEmailOtp(null);
        user.setEmailOtpExpiry(null);
        userRepo.save(user);

        return ResponseEntity.ok(Map.of("message", "Email verified successfully"));
    }

    /* ---------------- RESEND OTP ---------------- */
    @PostMapping("/resend-otp")
    public ResponseEntity<?> resendOtp(@RequestBody Map<String, String> body) {
        String email = body.get("email");

        Optional<User> opt = userRepo.findByEmail(email);
        if (opt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "User not found"));
        }

        User user = opt.get();

        if (user.isEmailVerified()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email already verified"));
        }

        String otp = generateOtp();
        user.setEmailOtp(otp);
        user.setEmailOtpExpiry(Instant.now().plusSeconds(300));
        userRepo.save(user);

        try {
            emailService.sendOtp(email, otp);
        } catch (Exception ex) {
            log.error("OTP delivery failed");
        }

        return ResponseEntity.ok(Map.of("message", "OTP resent successfully"));
    }

    /* ---------------- LOGIN ---------------- */
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {

        String email = body.get("email");
        String password = body.get("password");
        if (email==null || email.length()>254 || password==null ||
                password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            return ResponseEntity.status(401).body(Map.of("message","Check email and password."));

        Optional<User> opt = userRepo.findByEmail(email);
        if (opt.isEmpty() || !passwordEncoder.matches(password, opt.get().getPassword())) {
            return ResponseEntity.status(401).body(Map.of("message", "Invalid credentials"));
        }

        User user = opt.get();

        if (!user.isEmailVerified()) {
            return ResponseEntity.status(403).body(Map.of(
                    "message", "Email not verified",
                    "email", user.getEmail()));
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole(), user.getPassword());

        return ResponseEntity.ok(Map.of(
                "token", token,
                "name", user.getName(),
                "email", user.getEmail(),
                "role", user.getRole()));
    }
}
