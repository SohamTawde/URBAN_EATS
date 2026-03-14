package com.Javadine.repository;

import com.Javadine.model.Feedback;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FeedbackRepository extends MongoRepository<Feedback, String> {
    List<Feedback> findAllByOrderByWhenDesc();
    List<Feedback> findByUserEmailOrderByWhenDesc(String email);
    boolean existsByOrderId(String orderId);
}
