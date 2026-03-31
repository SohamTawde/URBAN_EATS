package com.Javadine.service;

import com.Javadine.model.Order;
import com.Javadine.repository.OrderRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class OrderService {
    private final OrderRepository repo;

    public OrderService(OrderRepository repo) {
        this.repo = repo;
    }

    public Order createOrder(Order order) {
        return repo.save(order);
    }

    public List<Order> listAll() {
        return repo.findAllByOrderByWhenDesc();
    }

    public List<Order> listForUser(String email) {
        return repo.findByUserEmailOrderByWhenDesc(email);
    }

    public Optional<Order> findById(String id) {
        return repo.findById(id);
    }

    public Order update(Order order) {
        return repo.save(order);
    }
}
