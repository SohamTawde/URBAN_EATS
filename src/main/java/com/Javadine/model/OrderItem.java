package com.Javadine.model;

import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderItem {
    private String id;                             // matches Food.id
    private String name;
    private double price;                          // base price of item
    private int qty;
    private String img;

    /** Add-on names chosen by user e.g. ["Extra Cheese", "Spicy Sauce"] */
    private List<String> selectedCustomizations;

    /** Total extra cost from add-ons for this item (e.g. 30.0 + 20.0 = 50.0) */
    private double customizationTotal;

    /** Free-text note from user e.g. "Less spicy please" */
    private String specialInstructions;
}
