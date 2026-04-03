package com.Javadine.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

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
    private int ratingCount;
    private int eta;
    private boolean veg;
    private String img; // path or URL (e.g. /assets/pizza.jpeg)
    private boolean available = true;

    private String description;
    private List<String> ingredients;

    /**
     * Optional Dominos/McDonald's-style customization options.
     * Grouped by category (e.g. "Toppings", "Crust", "Size").
     * Null or empty = no customization modal for this item.
     */
    private List<Customization> customizations;
}
