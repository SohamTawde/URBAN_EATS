package com.Javadine.service;

import com.Javadine.model.Feedback;
import com.Javadine.repository.FeedbackRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Map;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;

import com.Javadine.model.Order;
import com.Javadine.repository.OrderRepository;

@Service
public class FeedbackService {
    private final FeedbackRepository repo;
    private final FoodRepository foodRepo;
    private final OrderRepository orderRepo;

    public FeedbackService(FeedbackRepository repo, FoodRepository foodRepo, OrderRepository orderRepo) {
        this.repo = repo;
        this.foodRepo = foodRepo;
        this.orderRepo = orderRepo;
    }

    public Feedback createFeedback(Feedback f) {
        if (f.getWhen() == null) f.setWhen(Instant.now());
        
        // Enforce constraint: customer cannot give feedback unless order is delivered
        if (f.getOrderId() != null && !f.getOrderId().isBlank()) {
            Optional<Order> orderOpt = orderRepo.findById(f.getOrderId());
            if (orderOpt.isPresent()) {
                if (!"Delivered".equalsIgnoreCase(orderOpt.get().getStatus())) {
                    throw new IllegalArgumentException("Feedback can only be submitted for delivered orders.");
                }
            }
        }
        
        // Dynamically update individual item ratings if present
        if (f.getItemRatings() != null && !f.getItemRatings().isEmpty()) {
            for (Map.Entry<String, Integer> entry : f.getItemRatings().entrySet()) {
                String foodId = entry.getKey();
                int incomingRating = entry.getValue();
                if (incomingRating < 1 || incomingRating > 5) continue;

                Optional<Food> foodOpt = foodRepo.findById(foodId);
                if (foodOpt.isPresent()) {
                    Food food = foodOpt.get();
                    int currentCount = food.getRatingCount() == 0 && food.getRating() > 0 ? 1 : food.getRatingCount();
                    double currentRating = food.getRating();
                    
                    double newRating = ((currentRating * currentCount) + incomingRating) / (currentCount + 1);
                    // Standardize to 1 decimal place
                    newRating = Math.round(newRating * 10.0) / 10.0;
                    
                    food.setRating(newRating);
                    food.setRatingCount(currentCount + 1);
                    foodRepo.save(food);
                }
            }
        }
        
        return repo.save(f);
    }

    public List<Feedback> listAll() {
        return repo.findAllByOrderByWhenDesc();
    }

    public List<Feedback> listForUser(String email) {
        return repo.findByUserEmailOrderByWhenDesc(email);
    }

    public Optional<Feedback> findById(String id) {
        return repo.findById(id);
    }

    public Feedback replyToFeedback(String id, String reply, String replyBy) {
        Optional<Feedback> opt = repo.findById(id);
        if (opt.isEmpty()) throw new IllegalArgumentException("Feedback not found");
        Feedback f = opt.get();
        f.setReply(reply);
        f.setReplyBy(replyBy);
        f.setReplyWhen(Instant.now());
        return repo.save(f);
    }

    public boolean hasFeedbackForOrder(String orderId) {
        return repo.existsByOrderId(orderId);
    }
}
