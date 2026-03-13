package com.Javadine.controller;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import com.Javadine.security.JwtUtil;
import com.Javadine.service.EmailService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Random;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailService emailService;

    public AuthController(
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            EmailService emailService
    ) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailService = emailService;
    }

    /* ---------------- OTP helper ---------------- */
    private String generateOtp() {
        return String.valueOf(100000 + new Random().nextInt(900000));
    }

    /* ---------------- SIGNUP ---------------- */
    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody User user) {

        if (userRepo.findByEmail(user.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email already exists"));
        }

        user.setPassword(passwordEncoder.encode(user.getPassword()));
        user.setRole(user.getRole() == null ? "USER" : user.getRole().toUpperCase());

        String otp = generateOtp();
        user.setEmailOtp(otp);
        user.setEmailOtpExpiry(Instant.now().plusSeconds(300)); // 5 minutes
        user.setEmailVerified(false);


        userRepo.save(user);
        emailService.sendOtp(user.getEmail(), otp);

        return ResponseEntity.ok(Map.of(
                "message", "OTP sent to email. Please verify.",
                "email", user.getEmail()
        ));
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
        emailService.sendOtp(email, otp);


        return ResponseEntity.ok(Map.of("message", "OTP resent successfully"));
    }

    /* ---------------- LOGIN ---------------- */
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {

        String email = body.get("email");
        String password = body.get("password");

        Optional<User> opt = userRepo.findByEmail(email);
        if (opt.isEmpty() || !passwordEncoder.matches(password, opt.get().getPassword())) {
            return ResponseEntity.status(401).body(Map.of("message", "Invalid credentials"));
        }

        User user = opt.get();

        if (!user.isEmailVerified()) {
            return ResponseEntity.status(403).body(Map.of(
                    "message", "Email not verified",
                    "email", user.getEmail()
            ));
        }

        String token = jwtUtil.generateToken(user.getEmail());

        return ResponseEntity.ok(Map.of(
                "token", token,
                "name", user.getName(),
                "email", user.getEmail(),
                "role", user.getRole()
        ));
    }
}
