package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.model.Coupon;
import com.Javadine.service.OrderService;
import com.Javadine.repository.CouponRepository;
import com.Javadine.repository.OrderRepository;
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
    private final CouponRepository couponRepository;
    private final OrderRepository orderRepository;

    public OrderController(OrderService service, JwtUtil jwtUtil, LoyaltyController loyaltyController, CouponRepository couponRepository, OrderRepository orderRepository) {
        this.service = service;
        this.jwtUtil = jwtUtil;
        this.loyaltyController = loyaltyController;
        this.couponRepository = couponRepository;
        this.orderRepository = orderRepository;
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

            service.prepare(order,false);
            if (!List.of("CASH","COD").contains(order.getPaymentMethod()) &&
                    !OrderService.localTestPayments())
                return ResponseEntity.badRequest().body(Map.of("error","Online payments unavailable. Choose cash."));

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
            int coinsToRedeem = Math.min(order.getCoinsRedeemed(), (int)Math.floor(subtotal * MAX_COIN_DISCOUNT_PERCENT));
            double discount = coinsToRedeem;
            order.setCoinsRedeemed(coinsToRedeem);
            order.setDiscountFromCoins(discount);

            // --- Exclusivity Check ---
            if (order.getCoinsRedeemed() > 0 && order.getCouponCode() != null && !order.getCouponCode().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Coupons and Loyalty Coins cannot be used together in the same order"));
            }

            // --- Coupon handling ---
            double couponDiscount = 0.0;
            if (order.getCouponCode() != null && !order.getCouponCode().isBlank()) {
                Coupon coupon = couponRepository.findByCodeIgnoreCase(order.getCouponCode().trim());
                if (coupon == null || !coupon.isActive()) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Invalid or inactive coupon."));
                }
                if (subtotal < coupon.getMinCartValue()) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Minimum cart value for this coupon is ₹" + coupon.getMinCartValue()));
                }
                long orderCount = orderRepository.countByUserEmail(email);
                if ("NEW_USERS".equalsIgnoreCase(coupon.getTargetUsers()) && orderCount > 0) {
                    return ResponseEntity.badRequest().body(Map.of("error", "This coupon is only for new users."));
                }
                couponDiscount = coupon.getDiscountValue();
                order.setDiscountFromCoupon(couponDiscount);
            } else {
                order.setCouponCode(null);
                order.setDiscountFromCoupon(0.0);
            }

            // --- Grand total ---
            double total = subtotal + deliveryCharge + gstAmt + cgstAmt - discount - couponDiscount;
            // Prevent negative total
            if (total < 0) total = 0.0;
            order.setTotal(Math.round(total * 100.0) / 100.0);

            int coinsEarned = LoyaltyController.calculateCoinsEarned(subtotal);
            order.setCoinsEarned(coinsEarned);
            if (coinsToRedeem>0 && !loyaltyController.deductCoins(email,coinsToRedeem))
                return ResponseEntity.badRequest().body(Map.of("error","Insufficient loyalty coins"));
            Order saved;
            try {
                saved = service.createOrder(order);
            } catch (RuntimeException failure) {
                if (coinsToRedeem>0) loyaltyController.awardCoins(email,coinsToRedeem);
                throw failure;
            }
            loyaltyController.awardCoins(email,coinsEarned);
            return ResponseEntity.ok(saved);

        } catch (IllegalArgumentException invalid) {
            return ResponseEntity.badRequest().body(Map.of("error","Check menu, quantities and options."));
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("error", "Failed to place order."));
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
                    if (!List.of("PLACED","PREPARING","OUT_FOR_DELIVERY","DELIVERED").contains(newStatus)
                            || List.of("Cancelled","CANCELLED","PAID","DELIVERED").contains(order.getStatus()))
                        return ResponseEntity.status(409).build();
                    var saved = service.transition(order,newStatus);
                    if (saved == null) return ResponseEntity.status(409).build();
                    return ResponseEntity.ok(saved);
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // CUSTOMER: Cancel order
    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelOrder(@PathVariable String id, Principal principal) {
        return service.findById(id)
                .map(order -> {
                    if (order.getUserEmail().equalsIgnoreCase(principal.getName())) {
                        if ("Pending".equalsIgnoreCase(order.getStatus())) {
                            var saved = service.transition(order,"Cancelled");
                            if (saved == null) return ResponseEntity.status(409).build();
                            return ResponseEntity.ok(saved);
                        } else {
                            return ResponseEntity.badRequest().body(Map.of("error", "Order cannot be cancelled at this stage."));
                        }
                    }
                    return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
