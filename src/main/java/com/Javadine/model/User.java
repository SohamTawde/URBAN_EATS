package com.Javadine.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "users")
public class User {

    @Id
    private String id;

    private String name;
    private String email;
    private String phone;
    private String deliveryAddress;
    private String password;

    // USER / OWNER / ADMIN
    private String role = "USER";

    /* ---------- EMAIL VERIFICATION ---------- */
    private boolean emailVerified ;
    private String emailOtp;
    private Instant emailOtpExpiry;

    /* ---------- LOYALTY COINS ---------- */
    private int loyaltyCoins = 0;
}
