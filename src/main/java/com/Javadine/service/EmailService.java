package com.Javadine.service;

public interface EmailService {
    void sendPasswordResetEmail(String to, String resetLink);

    // ✅ ADD THIS METHOD
    void sendOtp(String to, String otp);
}
