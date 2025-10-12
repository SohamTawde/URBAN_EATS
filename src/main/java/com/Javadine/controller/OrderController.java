package com.Javadine.controller;

import com.Javadine.model.Order;
import com.Javadine.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService service;

    public OrderController(OrderService service) {
        this.service = service;
    }

    // Customer can create an order (requires auth in filter)
    @PostMapping
    public ResponseEntity<Order> placeOrder(@RequestBody Order order) {
        Order saved = service.createOrder(order);
        return ResponseEntity.ok(saved);
    }

    // Owner-only: list all orders
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping("/all")
    public ResponseEntity<List<Order>> listAllOrders() {
        return ResponseEntity.ok(service.listAll());
    }

    // Authenticated user: list own orders
    @GetMapping("/me")
    public ResponseEntity<List<Order>> myOrders(@RequestParam String email) {
        return ResponseEntity.ok(service.listForUser(email));
    }

    // Owner-only: update status
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/{id}/status")
    public ResponseEntity<Order> updateStatus(@PathVariable String id, @RequestBody String status) {
        return service.findById(id).map(o -> {
            o.setStatus(status);
            return ResponseEntity.ok(service.update(o));
        }).orElseGet(() -> ResponseEntity.notFound().build());
    }
}
