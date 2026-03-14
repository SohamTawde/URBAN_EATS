package com.Javadine.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "job_listings")
public class JobListing {
    @Id
    private String id;
    private String title;
    private String description;
    private String requiredSkills;
}
