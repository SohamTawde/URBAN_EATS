package com.Javadine.service.impl;

import com.Javadine.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class EmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;

    public EmailServiceImpl(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    private static final Logger log = LoggerFactory.getLogger(EmailServiceImpl.class);

    @Async
    @Override
    public void sendPasswordResetEmail(String to, String resetLink) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(to);
            message.setSubject("JAVADINE – Password Reset");
            message.setText(
                    "Click the link below to reset your password:\n\n" +
                            resetLink +
                            "\n\nThis link is valid for a limited time."
            );
            mailSender.send(message);
            log.info("Password reset email sent to {}", to);
        } catch (Exception ex) {
            log.error("Failed to send password reset email to {}: {}", to, ex.getMessage());
        }
    }

    @Async
    @Override
    public void sendOtp(String to, String otp) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(to);
            message.setSubject("URBAN EATS – Email Verification OTP");
            message.setText(
                    "Your OTP for email verification is:\n\n" +
                            otp +
                            "\n\nThis OTP is valid for 5 minutes.\n\n" +
                            "— URBAN EATS Team"
            );
            mailSender.send(message);
            log.info("OTP email sent to {}", to);
        } catch (Exception ex) {
            log.error("Failed to send OTP email to {}: {}", to, ex.getMessage());
        }
    }
}
