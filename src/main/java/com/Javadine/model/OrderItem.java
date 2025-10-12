package com.Javadine.model;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderItem {
    private String id;   // matches Food.id
    private String name;
    private double price;
    private int qty;
    private String img;
}
