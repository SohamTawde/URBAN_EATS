package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dinein")
public class DineInController {

    private final OrderService service;

    public DineInController(OrderService service) {
        this.service = service;
    }

    @PreAuthorize("hasAnyRole('WAITER', 'MANAGER', 'KITCHEN', 'OWNER')")
    @GetMapping("/active")
    public ResponseEntity<List<Order>> getActiveOrders() {
        return ResponseEntity.ok(service.listActiveDineInOrders());
    }

    @PreAuthorize("hasAnyRole('WAITER', 'MANAGER', 'KITCHEN', 'OWNER')")
    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        String newStatus = body.get("status");
        if (newStatus == null || newStatus.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing status"));
        }
        
        return service.findById(id)
                .map(order -> {
                    order.setStatus(newStatus.trim());
                    return ResponseEntity.ok(service.update(order));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
