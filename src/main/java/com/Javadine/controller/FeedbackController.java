package com.Javadine.controller;

import com.Javadine.model.Feedback;
import com.Javadine.service.FeedbackService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    private final FeedbackService service;

    public FeedbackController(FeedbackService service) {
        this.service = service;
    }

    // Anyone (auth or not) can post feedback — include userEmail if logged-in
    @PostMapping
    public ResponseEntity<?> postFeedback(@RequestBody Feedback fb) {
        if (fb == null || (fb.getMessage() == null || fb.getMessage().isBlank())) {
            return ResponseEntity.badRequest().body(Map.of("error", "message is required"));
        }
        Feedback saved = service.createFeedback(fb);
        return ResponseEntity.ok(saved);
    }

    // Owner-only: list all feedback
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping("/all")
    public ResponseEntity<List<Feedback>> listAll() {
        return ResponseEntity.ok(service.listAll());
    }

    // User: list own feedback by email
    @GetMapping("/me")
    public ResponseEntity<List<Feedback>> myFeedback(@RequestParam String email) {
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
