package com.Javadine.model;

import lombok.*;

/**
 * Embeddable customization option for a food item.
 * Example: Extra Cheese (₹30), Spicy Sauce (₹20)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Customization {
    private String name;       // e.g. "Extra Cheese"
    private double price;      // additional cost, e.g. 30.0
    private String category;   // e.g. "Toppings", "Crust", "Size", "Sauce"
}
