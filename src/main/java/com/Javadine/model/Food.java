package com.Javadine.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "foods")
public class Food {
    @Id
    private String id;

    private String name;
    private String category;
    private double price;
    private double rating;
    private int eta;
    private boolean veg;
    private String img; // path or URL (e.g. /assets/pizza.jpeg)
}
