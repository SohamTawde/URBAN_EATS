package com.Javadine.service;

import com.Javadine.model.PasswordResetToken;

public interface PasswordResetService {
    PasswordResetToken createTokenForUser(String userId);
    boolean validateToken(String token);
    String consumeToken(String token);

}
