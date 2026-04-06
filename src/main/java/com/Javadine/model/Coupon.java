package com.Javadine.model;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "coupons")
public class Coupon {
    @Id
    private String id;
    private String code;
    private double discountAmount;
    private double minCartValue;
    private boolean onlyNewUsers;
    private String description;
    private boolean active = true;

    // Getters
    public String getId() { return id; }
    public String getCode() { return code; }
    public double getDiscountAmount() { return discountAmount; }
    public double getMinCartValue() { return minCartValue; }
    public boolean isOnlyNewUsers() { return onlyNewUsers; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }

    // Setters
    public void setId(String id) { this.id = id; }
    public void setCode(String code) { this.code = code; }
    public void setDiscountAmount(double discountAmount) { this.discountAmount = discountAmount; }
    public void setMinCartValue(double minCartValue) { this.minCartValue = minCartValue; }
    public void setOnlyNewUsers(boolean onlyNewUsers) { this.onlyNewUsers = onlyNewUsers; }
    public void setDescription(String description) { this.description = description; }
    public void setActive(boolean active) { this.active = active; }
}
