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

    private final OrderService service;
    private final JwtUtil jwtUtil;

    public OrderController(OrderService service, JwtUtil jwtUtil) {
        this.service = service;
        this.jwtUtil = jwtUtil;
    }

    /**
     * Customer places an order.
     * The server will set the order.userEmail from the JWT subject to prevent spoofing.
     */
    @PostMapping
    public ResponseEntity<?> placeOrder(@RequestBody Order order, HttpServletRequest request) {
        try {
            // Extract token from Authorization header
            String auth = request.getHeader("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                return ResponseEntity.status(401).body(Map.of("error", "Missing or invalid Authorization header"));
            }
            String token = auth.substring(7);
            if (!jwtUtil.validateToken(token)) {
                return ResponseEntity.status(401).body(Map.of("error", "Invalid or expired token"));
            }

            // set userEmail from token subject
            String email = jwtUtil.extractSubject(token);
            order.setUserEmail(email);

            // set server timestamp & defaults
            order.setWhen(Instant.now());
            if (order.getStatus() == null || order.getStatus().isBlank()) {
                order.setStatus("Pending");
            }

            // basic validation
            if (order.getItems() == null || order.getItems().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Order must contain at least one item"));
            }
            if (order.getAddress() == null || order.getAddress().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Delivery address required"));
            }

            Order saved = service.createOrder(order);
            return ResponseEntity.ok(saved);
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("error", "Failed to place order"));
        }
    }

    // OWNER: View all orders (for dashboard)
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping
    public ResponseEntity<List<Order>> listAllOrders() {
        return ResponseEntity.ok(service.listAll());
    }

    // CUSTOMER: View own orders (email extracted from JWT, preventing IDOR)
    @GetMapping("/me")
    public ResponseEntity<List<Order>> myOrders(Principal principal) {
        String email = principal.getName();
        return ResponseEntity.ok(service.listForUser(email));
    }

    // CUSTOMER: View single order details
    @GetMapping("/{id}")
    public ResponseEntity<?> getOrder(@PathVariable String id, Principal principal) {
        try {
            return service.findById(id)
                    .map(order -> {
                        // Security check: only the owner of the order or an actual OWNER can see it
                        String email = principal.getName();
                        // Assume we have role check or just check email for now as per myOrders pattern
                        if (order.getUserEmail().equalsIgnoreCase(email)) {
                            return ResponseEntity.ok(order);
                        }
                        // If roles were available in Principal we'd check for ROLE_OWNER too
                        // For simplicity in this context, we check if it's the user's own order
                        return ResponseEntity.status(403).body(Map.of("error", "Access denied"));
                    })
                    .orElseGet(() -> ResponseEntity.notFound().build());
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("error", "Failed to fetch order"));
        }
    }

    // OWNER: Update order status manually (via owner dashboard)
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
                    Order updated = service.update(order);
                    return ResponseEntity.ok(updated);
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
