package com.Javadine.repository;

import com.Javadine.model.Order;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrderRepository extends MongoRepository<Order, String> {
    List<Order> findByUserEmailOrderByWhenDesc(String email);
    List<Order> findAllByOrderByWhenDesc();
    long countByUserEmail(String email);
}
