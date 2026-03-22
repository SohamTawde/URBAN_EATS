package com.Javadine.service.impl;

import com.Javadine.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

@Service
public class EmailServiceImpl implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailServiceImpl.class);

    @Value("${resend.api.key}")
    private String resendApiKey;

    @Value("${resend.from.email:onboarding@resend.dev}")
    private String fromEmail;

    private final RestTemplate restTemplate;

    public EmailServiceImpl(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    private void sendViaResend(String to, String subject, String content) {
        if (resendApiKey == null || resendApiKey.isEmpty() || resendApiKey.equals("${RESEND_API_KEY}")) {
            log.warn("RESEND_API_KEY is not set. Email to {} with subject '{}' was NOT sent.", to, subject);
            return;
        }

        try {
            String url = "https://api.resend.com/emails";

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(resendApiKey);

            Map<String, Object> body = new HashMap<>();
            body.put("from", fromEmail);
            body.put("to", Collections.singletonList(to));
            body.put("subject", subject);
            body.put("html", content);

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

            log.info("Sending email to {} via Resend API...", to);
            restTemplate.postForObject(url, request, String.class);
            log.info("Successfully sent email to {} via Resend API.", to);

        } catch (Exception ex) {
            log.error("Failed to send email to {} via Resend API: {}", to, ex.getMessage());
        }
    }

    @Async
    @Override
    public void sendPasswordResetEmail(String to, String resetLink) {
        String content = "<h3>JAVADINE – Password Reset</h3>" +
                "<p>Click the link below to reset your password:</p>" +
                "<p><a href=\"" + resetLink + "\">Reset Password Link</a></p>" +
                "<p>This link is valid for a limited time.</p>";
        sendViaResend(to, "JAVADINE – Password Reset", content);
    }

    @Async
    @Override
    public void sendOtp(String to, String otp) {
        String content = "<h3>URBAN EATS – Email Verification OTP</h3>" +
                "<p>Your OTP for email verification is:</p>" +
                "<h2 style=\"color: #e11d48;\">" + otp + "</h2>" +
                "<p>This OTP is valid for 5 minutes.</p>" +
                "<hr/>" +
                "<p>— URBAN EATS Team</p>";
        sendViaResend(to, "URBAN EATS – Email Verification OTP", content);
    }
}
