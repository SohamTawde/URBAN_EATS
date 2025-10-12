package com.Javadine.model;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Document(collection = "orders")
public class Order {
    @Id
    private String id;           // Mongo-generated or you can generate custom
    private String userEmail;
    private Instant when;
    private List<OrderItem> items;
    private double total;
    private String status;       // e.g. Ongoing, Delivered, Cancelled
    private String address;
}
