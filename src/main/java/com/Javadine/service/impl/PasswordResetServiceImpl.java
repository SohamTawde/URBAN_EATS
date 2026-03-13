package com.Javadine.service.impl;

import com.Javadine.model.PasswordResetToken;
import com.Javadine.repository.PasswordResetTokenRepository;
import com.Javadine.service.PasswordResetService;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Optional;

@Service
public class PasswordResetServiceImpl implements PasswordResetService {

    private final PasswordResetTokenRepository repo;
    private final SecureRandom secureRandom = new SecureRandom();

    public PasswordResetServiceImpl(PasswordResetTokenRepository repo) {
        this.repo = repo;
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    @Override
    public PasswordResetToken createTokenForUser(String userId) {
        PasswordResetToken token = new PasswordResetToken();
        token.setToken(generateToken());
        token.setUserId(userId);
        token.setExpiresAt(Instant.now().plus(1, ChronoUnit.HOURS));
        token.setUsed(false);
        return repo.save(token);
    }

    @Override
    public boolean validateToken(String token) {
        Optional<PasswordResetToken> t = repo.findByToken(token);
        return t.isPresent() && !t.get().isUsed() && t.get().getExpiresAt().isAfter(Instant.now());
    }

    @Override
    public String getUserIdIfValid(String token) {
        return repo.findByToken(token)
                .filter(t -> !t.isUsed() && t.getExpiresAt().isAfter(Instant.now()))
                .map(PasswordResetToken::getUserId)
                .orElse(null);
    }

    @Override
    public void markTokenAsUsed(String token) {
        repo.findByToken(token).ifPresent(t -> {
            t.setUsed(true);
            repo.save(t);
        });
    }
}
