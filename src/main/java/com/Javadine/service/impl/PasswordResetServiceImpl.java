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
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;

@Service
public class PasswordResetServiceImpl implements PasswordResetService {

    private final PasswordResetTokenRepository repo;
    private final SecureRandom secureRandom = new SecureRandom();

    private final MongoTemplate mongo;
    public PasswordResetServiceImpl(PasswordResetTokenRepository repo, MongoTemplate mongo) {
        this.mongo=mongo;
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
    public String consumeToken(String token) {
        if (token == null || token.isBlank()) return null;
        var criteria=Criteria.where("token").is(token).and("used").is(false).and("expiresAt").gt(Instant.now());
        var ticket=mongo.findAndModify(Query.query(criteria), new Update().set("used",true), PasswordResetToken.class);
        return ticket == null ? null : ticket.getUserId();
    }
}
