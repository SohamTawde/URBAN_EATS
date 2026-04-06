package com.Javadine.model;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "inventory")
public class Inventory {
    @Id
    private String id;
    private String itemName;
    private double quantity;
    private String unit;
    private double threshold;

    public Inventory() {}

    public Inventory(String itemName, double quantity, String unit, double threshold) {
        this.itemName = itemName;
        this.quantity = quantity;
        this.unit = unit;
        this.threshold = threshold;
    }

    public String getId() { return id; }
    public String getItemName() { return itemName; }
    public double getQuantity() { return quantity; }
    public String getUnit() { return unit; }
    public double getThreshold() { return threshold; }

    public void setId(String id) { this.id = id; }
    public void setItemName(String itemName) { this.itemName = itemName; }
    public void setQuantity(double quantity) { this.quantity = quantity; }
    public void setUnit(String unit) { this.unit = unit; }
    public void setThreshold(double threshold) { this.threshold = threshold; }
}
