package com.Javadine.service;

import com.Javadine.model.Feedback;
import com.Javadine.repository.FeedbackRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class FeedbackService {
    private final FeedbackRepository repo;

    public FeedbackService(FeedbackRepository repo) {
        this.repo = repo;
    }

    public Feedback createFeedback(Feedback f) {
        if (f.getWhen() == null) f.setWhen(Instant.now());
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
