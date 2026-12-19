package com.Javadine.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import jakarta.annotation.PostConstruct;

import java.security.Key;
import java.util.Date;

@Component
public class JwtUtil {

    @Value("${jwt.secret}")
    private String secretBase64;

    @Value("${jwt.expiration-ms:432000000}") // default 5 days
    private long expirationMs;

    private Key signingKey;

    @PostConstruct
    public void init() {
        byte[] keyBytes = Decoders.BASE64.decode(secretBase64);
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    // NEW: include role in claims
    public String generateToken(String subject, String role, String passwordHash) {
        Date now = new Date();
        Date exp = new Date(now.getTime() + Math.min(expirationMs, 28800000L));
        JwtBuilder b = Jwts.builder()
                .setSubject(subject)
                .claim("account", accountTag(passwordHash))
                .setIssuedAt(now)
                .setExpiration(exp)
                .signWith(signingKey, SignatureAlgorithm.HS256);

        if (role != null) {
            b.claim("role", role);
        }
        return b.compact();
    }

    // Keep the old convenience method for backward compatibility (no role)
    private String accountTag(String hash) {
        try {
            var mac = javax.crypto.Mac.getInstance("HmacSHA256");
            mac.init(signingKey);
            return java.util.Base64.getEncoder().encodeToString(mac.doFinal(
                    ("account:" + hash).getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) { throw new IllegalStateException(e); }
    }

    public boolean current(String token, String hash) {
        var claims = Jwts.parser().verifyWith((javax.crypto.SecretKey) signingKey).build()
                .parseSignedClaims(token).getPayload();
        return accountTag(hash).equals(claims.get("account"));
    }

    public String extractSubject(String token) {
        Claims claims = Jwts.parser()
                .verifyWith((javax.crypto.SecretKey) signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        return claims.getSubject();
    }

    // helper: try to extract role claim (may be null)
    public String extractRole(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith((javax.crypto.SecretKey) signingKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            Object r = claims.get("role");
            return r == null ? null : String.valueOf(r).toUpperCase().trim();
        } catch (JwtException e) {
            return null;
        }
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser().verifyWith((javax.crypto.SecretKey) signingKey).build().parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
