package com.Javadine.controller;

import com.Javadine.model.Feedback;
import com.Javadine.service.FeedbackService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    private final FeedbackService service;

    public FeedbackController(FeedbackService service) {
        this.service = service;
    }

    // Authenticated users can post feedback — userEmail set from JWT to prevent spoofing
    @PostMapping
    public ResponseEntity<?> postFeedback(@RequestBody Feedback fb, Principal principal) {
        if (fb == null || (fb.getMessage() == null || fb.getMessage().isBlank())) {
            return ResponseEntity.badRequest().body(Map.of("error", "message is required"));
        }
        if (fb.getOrderId() != null && !fb.getOrderId().isBlank()) {
            if (service.hasFeedbackForOrder(fb.getOrderId())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Feedback already submitted for this order"));
            }
        }
        // Set userEmail from authenticated principal, not from client payload
        if (principal != null) {
            fb.setUserEmail(principal.getName());
        }
        try {
            Feedback saved = service.createFeedback(fb);
            return ResponseEntity.ok(saved);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    // Owner-only: list all feedback
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping("/all")
    public ResponseEntity<List<Feedback>> listAll() {
        return ResponseEntity.ok(service.listAll());
    }

    // User: list own feedback (email extracted from JWT, preventing IDOR)
    @GetMapping("/me")
    public ResponseEntity<List<Feedback>> myFeedback(Principal principal) {
        String email = principal.getName();
        return ResponseEntity.ok(service.listForUser(email));
    }

    // Owner-only: reply to feedback
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/{id}/reply")
    public ResponseEntity<?> reply(@PathVariable String id, @RequestBody Map<String, String> body) {
        String reply = body.get("reply");
        String replyBy = body.get("replyBy");
        if (reply == null || reply.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "reply required"));
        }
        try {
            Feedback updated = service.replyToFeedback(id, reply.trim(), replyBy == null ? "Owner" : replyBy);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.notFound().build();
        }
    }
}
