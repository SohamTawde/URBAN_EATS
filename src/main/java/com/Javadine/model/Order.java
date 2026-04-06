package com.Javadine.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "orders")
public class Order {
    @Id
    private String id;
    private String userEmail;
    private Instant when;
    private List<OrderItem> items;
    private double subtotal;       // items total before tax/delivery
    private double deliveryCharge; // delivery fee
    private double gst;            // CGST (2.5%) amount in ₹
    private double cgst;           // SGST (2.5%) amount in ₹
    private double total;          // final grand total
    private String status;         // e.g. Pending, Preparing, Out_For_Delivery, Delivered, Cancelled
    private String address;
    private String paymentMethod;  // CASH / UPI

    /* ---------- DINE-IN SYSTEM ---------- */
    private String tableNumber;
    private String specialInstructions;
    private String orderType;      // ONLINE / DINE_IN

    /* ---------- LOYALTY COINS ---------- */
    private int coinsRedeemed;         // coins spent at checkout for discount
    private double discountFromCoins;  // ₹ discount applied from coins
    private int coinsEarned;           // coins awarded after order placed

    /* ---------- COUPONS ---------- */
    private String couponCode;
    private double couponDiscount;
}

