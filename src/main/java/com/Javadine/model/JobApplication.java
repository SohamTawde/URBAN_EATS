package com.Javadine.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDateTime;

@Data
@Document(collection = "job_applications")
public class JobApplication {
    @Id
    private String id;
    private String applicantName;
    private String email;
    private String phoneNumber;
    private String positionAppliedFor;
    
    // CV data logic (Base64 is easiest to transmit)
    private String cvBase64;
    private String cvFileName;
    private String cvContentType; // e.g., application/pdf

    private String status; // Pending, Accepted, Rejected
    private LocalDateTime appliedAt;
}
