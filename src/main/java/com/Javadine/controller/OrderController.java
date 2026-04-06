package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.model.Coupon;
import com.Javadine.model.OrderItem;
import com.Javadine.repository.CouponRepository;
import com.Javadine.repository.InventoryRepository;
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

    private static final double DELIVERY_FEE_THRESHOLD = 500.0;
    private static final double DELIVERY_FEE = 40.0;
    private static final double GST_RATE  = 0.025; 
    private static final double CGST_RATE = 0.025;
    private static final double MAX_COIN_DISCOUNT_PERCENT = 0.20;

    private final OrderService service;
    private final JwtUtil jwtUtil;
    private final LoyaltyController loyaltyController;
    private final CouponRepository couponRepo;
    private final InventoryRepository inventoryRepo;

    public OrderController(OrderService service, JwtUtil jwtUtil, LoyaltyController loyaltyController, CouponRepository couponRepo, InventoryRepository inventoryRepo) {
        this.service = service;
        this.jwtUtil = jwtUtil;
        this.loyaltyController = loyaltyController;
        this.couponRepo = couponRepo;
        this.inventoryRepo = inventoryRepo;
    }

    private void deductInventory(InventoryRepository repo, String name, double amount) {
        repo.findByItemName(name).ifPresent(inv -> {
            inv.setQuantity(Math.max(0, inv.getQuantity() - amount));
            repo.save(inv);
        });
    }

    @PostMapping
    public ResponseEntity<?> placeOrder(@RequestBody Order order, HttpServletRequest request) {
        try {
            // --- Auth ---
            String auth = request.getHeader("Authorization");
            if (auth != null && auth.startsWith("Bearer ")) {
                String token = auth.substring(7);
                if (jwtUtil.validateToken(token)) {
                    String email = jwtUtil.extractSubject(token);
                    if(order.getUserEmail() == null || order.getUserEmail().isBlank()) order.setUserEmail(email);
                }
            } else if (!"DINE_IN".equals(order.getOrderType())) {
                return ResponseEntity.status(401).body(Map.of("error", "Missing or invalid Authorization header"));
            }
            order.setWhen(Instant.now());

            if (order.getOrderType() == null || order.getOrderType().isBlank()) {
                order.setOrderType("ONLINE");
            }
            if (order.getStatus() == null || order.getStatus().isBlank()) {
                order.setStatus("DINE_IN".equals(order.getOrderType()) ? "PLACED" : "Pending");
            }

            if (order.getItems() == null || order.getItems().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Order must contain at least one item"));
            }
            if ("ONLINE".equals(order.getOrderType())) {
                if (order.getAddress() == null || order.getAddress().isBlank()) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Delivery address required"));
                }
            } else if ("DINE_IN".equals(order.getOrderType())) {
                if (order.getTableNumber() == null || order.getTableNumber().isBlank()) {
                    if (order.getUserEmail() != null && order.getUserEmail().contains("TABLE_")) {
                        order.setTableNumber(order.getUserEmail().substring(order.getUserEmail().lastIndexOf("_") + 1));
                    } else {
                        return ResponseEntity.badRequest().body(Map.of("error", "Table number required for dine-in orders"));
                    }
                }
                if (order.getAddress() == null || order.getAddress().isBlank()) {
                    order.setAddress("Dine-In Table: " + order.getTableNumber());
                }
            }

            // --- Subtotal ---
            double subtotal = order.getItems().stream()
                    .mapToDouble(it -> (it.getPrice() * it.getQty())
                                    + (it.getCustomizationTotal() * it.getQty()))
                    .sum();
            subtotal = Math.round(subtotal * 100.0) / 100.0;
            order.setSubtotal(subtotal);

            // --- Delivery charge ---
            double deliveryCharge = 0.0;
            if ("ONLINE".equals(order.getOrderType())) {
                deliveryCharge = subtotal >= DELIVERY_FEE_THRESHOLD ? 0.0 : DELIVERY_FEE;
            }
            order.setDeliveryCharge(deliveryCharge);

            // --- Tax ---
            double gstAmt  = Math.round(subtotal * GST_RATE  * 100.0) / 100.0;
            double cgstAmt = Math.round(subtotal * CGST_RATE * 100.0) / 100.0;
            order.setGst(gstAmt);
            order.setCgst(cgstAmt);

            // --- Loyalty coins redemption ---
            int coinsToRedeem = order.getCoinsRedeemed();
            double discount = 0.0;
            if (coinsToRedeem > 0) {
                double maxDiscount = subtotal * MAX_COIN_DISCOUNT_PERCENT;
                discount = Math.min(coinsToRedeem, maxDiscount); 
                boolean deducted = false;
                if(order.getUserEmail() != null) deducted = loyaltyController.deductCoins(order.getUserEmail(), coinsToRedeem);
                if (!deducted) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Insufficient loyalty coins"));
                }
                order.setCoinsRedeemed(coinsToRedeem);
                order.setDiscountFromCoins(Math.round(discount * 100.0) / 100.0);
            } else {
                order.setCoinsRedeemed(0);
                order.setDiscountFromCoins(0.0);
            }

            // --- Coupon handling ---
            double cDiscount = 0.0;
            String cCode = order.getCouponCode();
            if (cCode != null && !cCode.isBlank()) {
                Coupon dbC = couponRepo.findByCode(cCode.toUpperCase()).orElse(null);
                if (dbC != null && dbC.isActive() && subtotal >= dbC.getMinCartValue()) {
                    if (dbC.isOnlyNewUsers()) {
                        long userOrderCount = 0;
                        if(order.getUserEmail() != null) userOrderCount = service.listForUser(order.getUserEmail()).size();
                        if (userOrderCount == 0) cDiscount = dbC.getDiscountAmount();
                    } else {
                        cDiscount = dbC.getDiscountAmount();
                    }
                }
                order.setCouponDiscount(cDiscount);
                if (cDiscount == 0.0) order.setCouponCode(null);
            }

            // --- Grand total ---
            double total = subtotal + deliveryCharge + gstAmt + cgstAmt - discount - cDiscount;
            order.setTotal(Math.round(total * 100.0) / 100.0);

            // --- Inventory Decrement Logic ---
            for(OrderItem it : order.getItems()) {
                int qty = it.getQty();
                String name = it.getName().toLowerCase();
                if(name.contains("pizza")) deductInventory(inventoryRepo, "Cheese", 200 * qty);
                if(name.contains("burger")) deductInventory(inventoryRepo, "Vegetables", 100 * qty);
                if(name.contains("pasta")) deductInventory(inventoryRepo, "Tomatoes", 150 * qty);
                if(name.contains("chicken") || name.contains("biryani")) deductInventory(inventoryRepo, "Chicken", 250 * qty);
                deductInventory(inventoryRepo, "Flour", 100 * qty); 
            }

            // --- Save order ---
            Order saved = service.createOrder(order);

            int coinsEarned = LoyaltyController.calculateCoinsEarned(subtotal);
            saved.setCoinsEarned(coinsEarned);
            service.update(saved);
            if(order.getUserEmail() != null && !order.getUserEmail().contains("DINE_IN")) {
                loyaltyController.awardCoins(order.getUserEmail(), coinsEarned);
            }

            return ResponseEntity.ok(saved);

        } catch (Exception ex) {
            ex.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", "Failed to place order: " + ex.getMessage()));
        }
    }

    @PreAuthorize("hasRole('OWNER')")
    @GetMapping
    public ResponseEntity<List<Order>> listAllOrders() {
        return ResponseEntity.ok(service.listAll());
    }

    @GetMapping("/me")
    public ResponseEntity<List<Order>> myOrders(Principal principal) {
        return ResponseEntity.ok(service.listForUser(principal.getName()));
    }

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

    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/{id}")
    public ResponseEntity<?> updateOrderStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) return ResponseEntity.badRequest().body(Map.of("error", "Missing 'status' field"));
        return service.findById(id)
                .map(order -> {
                    order.setStatus(newStatus.trim());
                    return ResponseEntity.ok(service.update(order));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
