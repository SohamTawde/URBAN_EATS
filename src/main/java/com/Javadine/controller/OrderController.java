package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.service.OrderService;
import com.Javadine.security.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private static final double DELIVERY_FEE_THRESHOLD = 500.0; // free delivery above ₹500
    private static final double DELIVERY_FEE = 40.0;
    private static final double GST_RATE  = 0.025;  // CGST 2.5%
    private static final double CGST_RATE = 0.025;  // SGST 2.5%
    private static final double MAX_COIN_DISCOUNT_PERCENT = 0.20; // max 20% of subtotal

    private final OrderService service;
    private final JwtUtil jwtUtil;
    private final LoyaltyController loyaltyController;

    public OrderController(OrderService service, JwtUtil jwtUtil, LoyaltyController loyaltyController) {
        this.service = service;
        this.jwtUtil = jwtUtil;
        this.loyaltyController = loyaltyController;
    }

    /**
     * POST /api/orders — Customer places an order.
     * Server computes: subtotal, delivery charge, GST, CGST, coin discount, grand total.
     */
    @PostMapping
    public ResponseEntity<?> placeOrder(@RequestBody Order order, HttpServletRequest request) {
        try {
            // --- Auth ---
            String auth = request.getHeader("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                return ResponseEntity.status(401).body(Map.of("error", "Missing or invalid Authorization header"));
            }
            String token = auth.substring(7);
            if (!jwtUtil.validateToken(token)) {
                return ResponseEntity.status(401).body(Map.of("error", "Invalid or expired token"));
            }

            String email = jwtUtil.extractSubject(token);
            order.setUserEmail(email);
            order.setWhen(Instant.now());

            if (order.getStatus() == null || order.getStatus().isBlank()) {
                order.setStatus("Pending");
            }

            // --- Basic validation ---
            if (order.getItems() == null || order.getItems().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Order must contain at least one item"));
            }
            if (order.getAddress() == null || order.getAddress().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Delivery address required"));
            }

            // --- Subtotal (base price × qty + customisation extras × qty) ---
            double subtotal = order.getItems().stream()
                    .mapToDouble(it -> (it.getPrice() * it.getQty())
                                    + (it.getCustomizationTotal() * it.getQty()))
                    .sum();
            subtotal = Math.round(subtotal * 100.0) / 100.0;
            order.setSubtotal(subtotal);

            // --- Delivery charge ---
            double deliveryCharge = subtotal >= DELIVERY_FEE_THRESHOLD ? 0.0 : DELIVERY_FEE;
            order.setDeliveryCharge(deliveryCharge);

            // --- Tax (on food subtotal only, not delivery) ---
            double gstAmt  = Math.round(subtotal * GST_RATE  * 100.0) / 100.0;
            double cgstAmt = Math.round(subtotal * CGST_RATE * 100.0) / 100.0;
            order.setGst(gstAmt);
            order.setCgst(cgstAmt);

            // --- Loyalty coins redemption ---
            int coinsToRedeem = order.getCoinsRedeemed();
            double discount = 0.0;
            if (coinsToRedeem > 0) {
                double maxDiscount = subtotal * MAX_COIN_DISCOUNT_PERCENT;
                discount = Math.min(coinsToRedeem, maxDiscount); // 1 coin = ₹1
                boolean deducted = loyaltyController.deductCoins(email, coinsToRedeem);
                if (!deducted) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Insufficient loyalty coins"));
                }
                order.setCoinsRedeemed(coinsToRedeem);
                order.setDiscountFromCoins(Math.round(discount * 100.0) / 100.0);
            } else {
                order.setCoinsRedeemed(0);
                order.setDiscountFromCoins(0.0);
            }

            // --- Grand total ---
            double total = subtotal + deliveryCharge + gstAmt + cgstAmt - discount;
            order.setTotal(Math.round(total * 100.0) / 100.0);

            // --- Save order ---
            Order saved = service.createOrder(order);

            // --- Award loyalty coins (calculated on subtotal before discount) ---
            int coinsEarned = LoyaltyController.calculateCoinsEarned(subtotal);
            saved.setCoinsEarned(coinsEarned);
            service.update(saved);
            loyaltyController.awardCoins(email, coinsEarned);

            return ResponseEntity.ok(saved);

        } catch (Exception ex) {
            ex.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", "Failed to place order: " + ex.getMessage()));
        }
    }

    // OWNER: All orders — sorted newest first
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping
    public ResponseEntity<List<Order>> listAllOrders() {
        return ResponseEntity.ok(service.listAll());
    }

    // CUSTOMER: Own orders (email from JWT, prevents IDOR)
    @GetMapping("/me")
    public ResponseEntity<List<Order>> myOrders(Principal principal) {
        return ResponseEntity.ok(service.listForUser(principal.getName()));
    }

    // CUSTOMER: Single order details
    @GetMapping("/{id}")
    public ResponseEntity<?> getOrder(@PathVariable String id, Principal principal) {
        try {
            return service.findById(id)
                    .map(order -> {
                        if (order.getUserEmail().equalsIgnoreCase(principal.getName())) {
                            return ResponseEntity.ok(order);
                        }
                        return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
                    })
                    .orElseGet(() -> ResponseEntity.notFound().build());
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("error", "Failed to fetch order"));
        }
    }

    // OWNER: Update order status
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/{id}")
    public ResponseEntity<?> updateOrderStatus(@PathVariable String id,
                                               @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing 'status' field"));
        }
        return service.findById(id)
                .map(order -> {
                    order.setStatus(newStatus.trim());
                    return ResponseEntity.ok(service.update(order));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
