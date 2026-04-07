package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dine-in")
public class DineInController {

    private final OrderService service;

    public DineInController(OrderService service) {
        this.service = service;
    }

    /**
     * POST /api/dine-in
     * Waiter explicitly posts an order for a table. Unauthenticated.
     */
    @PostMapping
    public ResponseEntity<?> placeDineInOrder(@RequestBody Order order) {
        try {
            // Dine in logic
            order.setWhen(Instant.now());
            if (order.getStatus() == null || order.getStatus().isBlank()) {
                order.setStatus("PLACED");
            }

            // Must have a table reference via userEmail for dine-in logic
            if (order.getUserEmail() == null || !order.getUserEmail().startsWith("DINE_IN_")) {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid dine-in order. Missing table assigned email (DINE_IN_*)."));
            }

            double subtotal = 0;
            if (order.getItems() != null) {
                subtotal = order.getItems().stream()
                        .mapToDouble(it -> (it.getPrice() * it.getQty())
                                + (it.getCustomizationTotal() * it.getQty()))
                        .sum();
            }
            subtotal = Math.round(subtotal * 100.0) / 100.0;
            order.setSubtotal(subtotal);
            
            // Standard Dine-in GST/CGST
            double gstAmt  = Math.round(subtotal * 0.025 * 100.0) / 100.0;
            double cgstAmt = Math.round(subtotal * 0.025 * 100.0) / 100.0;
            order.setGst(gstAmt);
            order.setCgst(cgstAmt);

            // Grand total
            double total = subtotal + gstAmt + cgstAmt;
            order.setTotal(Math.round(total * 100.0) / 100.0);

            Order saved = service.createOrder(order);
            return ResponseEntity.ok(saved);

        } catch (Exception ex) {
            ex.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", "Failed to place dine-in order: " + ex.getMessage()));
        }
    }

    /**
     * GET /api/dine-in
     * Waiter/Kitchen fetches active dine-in orders. Unauthenticated.
     */
    @GetMapping
    public ResponseEntity<List<Order>> getDineInOrders() {
        // Fetch all orders and filter for DINE_IN internally
        List<Order> dineInOrders = service.listAll().stream()
                .filter(o -> o.getUserEmail() != null && o.getUserEmail().startsWith("DINE_IN_"))
                .collect(Collectors.toList());
        return ResponseEntity.ok(dineInOrders);
    }

    /**
     * PUT /api/dine-in/{id}
     * Progress order status. Kitchen uses this to 'PREPARING' or 'OUT_FOR_DELIVERY' (Ready).
     * Waiter uses this to mark 'DELIVERED' (Picked up / Paid).
     */
    @PutMapping("/{id}")
    public ResponseEntity<?> updateDineInStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing 'status' field"));
        }
        return service.findById(id)
                .map(order -> {
                    if (order.getUserEmail() == null || !order.getUserEmail().startsWith("DINE_IN_")) {
                        return ResponseEntity.badRequest().body(Map.of("error", "Not a dine-in order."));
                    }
                    order.setStatus(newStatus.trim());
                    return ResponseEntity.ok(service.update(order));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
