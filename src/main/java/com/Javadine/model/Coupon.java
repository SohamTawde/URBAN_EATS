package com.Javadine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "coupons")
public class Coupon {
    @Id
    private String id;
    private String code;
    private double discountValue;
    private double minCartValue;
    private String targetUsers; // "NEW_USERS" or "ALL_USERS"
    private String termsAndConditions;
    private boolean isActive;
}
