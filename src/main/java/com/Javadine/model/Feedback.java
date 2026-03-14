package com.Javadine.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "feedbacks")
public class Feedback {
    @Id
    private String id;
    private String userEmail;
    private String orderId;       // Link to the specific order
    private String name;
    private int rating;           // 1..5
    private String message;
    private Instant when;        // created timestamp

    // Owner reply
    private String reply;
    private String replyBy;      // owner name or email
    private Instant replyWhen;
}
