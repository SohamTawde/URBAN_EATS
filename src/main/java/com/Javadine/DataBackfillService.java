package com.Javadine;

import com.Javadine.model.Customization;
import com.Javadine.model.Food;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

@Component
public class DataBackfillService implements CommandLineRunner {

    @Autowired
    private MongoTemplate mongoTemplate;

    @Override
    public void run(String... args) throws Exception {
        if (!Boolean.parseBoolean(System.getenv("URBAN_BACKFILL_FOODS"))) return;
        System.out.println("====== RUNNING FOOD DATA BACKFILL ======");
        List<Food> foods = mongoTemplate.findAll(Food.class);
        for (Food food : foods) {
            boolean updated = false;
            String name = food.getName() != null ? food.getName().toLowerCase() : "";
            
            // Force update if it has the generic string
            boolean needsUpdate = food.getDescription() == null || food.getDescription().contains("signature") || food.getDescription().contains("Premium Ingredients");

            if (needsUpdate) {
                updated = true;
                if (name.contains("burger")) {
                    food.setDescription("A highly beloved, incredibly juicy burger layered with fresh toppings.");
                    food.setIngredients(Arrays.asList("Soft Bun", "House Patty", "Cheese", "Lettuce", "Secret Sauce"));
                    food.setCustomizations(Arrays.asList(
                            new Customization("Extra Cheese", 30.0, "Toppings"),
                            new Customization("Make it a Meal", 120.0, "Add-ons")
                    ));
                } else if (name.contains("pizza")) {
                    food.setDescription("Authentic, hand-tossed pizza baked to perfection in a brick oven.");
                    food.setIngredients(Arrays.asList("Hand-tossed Dough", "House Marinara", "Mozzarella", "Fresh Basil"));
                    food.setCustomizations(Arrays.asList(
                            new Customization("Extra Mozzarella", 50.0, "Cheese"),
                            new Customization("Cheesy Crust", 80.0, "Crust")
                    ));
                } else if (name.contains("pasta")) {
                     food.setDescription("Rich, creamy, and indulgent pasta tossed in our chef's special herbs.");
                     food.setIngredients(Arrays.asList("Penne Pasta", "Heavy Cream", "Aged Parmesan", "Garlic", "Parsley"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Garlic Bread", 60.0, "Sides")));
                } else if (name.contains("brownie")) {
                     food.setDescription("Warm, gooey chocolate fudge brownie with a crispy chocolate crust.");
                     food.setIngredients(Arrays.asList("Refined Flour", "Cocoa Powder", "Dark Chocolate", "Butter", "Sugar"));
                     food.setCustomizations(Arrays.asList(new Customization("Add Vanilla Ice Cream", 70.0, "Add-ons")));
                } else if (name.contains("vadapav") || name.contains("vada pav")) {
                     food.setDescription("The classic street food of Mumbai. Spicy, garlicky, and deeply comforting.");
                     food.setIngredients(Arrays.asList("Ladi Pav", "Spiced Potato Mash", "Besan (Gram Flour)", "Dry Garlic Chutney", "Fried Green Chilli"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Pav", 10.0, "Bread"), new Customization("Extra Chutney", 5.0, "Sides")));
                } else if (name.contains("bhaji")) {
                     food.setDescription("Mumbai's favorite. Soft buttery pav paired with a rich, spiced vegetable mash.");
                     food.setIngredients(Arrays.asList("Ladi Pav", "Mashed Mixed Vegetables", "Amul Butter", "Pav Bhaji Masala", "Chopped Onions"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Butter", 20.0, "Toppings"), new Customization("Extra Pair of Pav", 30.0, "Bread")));
                } else if (name.contains("jalebi")) {
                     food.setDescription("Crispy, golden, coiled sweets soaked in rich saffron syrup.");
                     food.setIngredients(Arrays.asList("All purpose flour", "Sugar Syrup", "Pure Ghee", "Saffron", "Cardamom"));
                     food.setCustomizations(Arrays.asList(new Customization("Add Rabdi", 40.0, "Add-ons")));
                } else if (name.contains("pani puri")) {
                     food.setDescription("Crispy hollow puris filled with spicy mint water and tangy tamarind chutney.");
                     food.setIngredients(Arrays.asList("Crispy Puri", "Spiced Potato & Chana Filling", "Mint-Coriander Water", "Sweet Tamarind Chutney"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Sukha Puri", 10.0, "Add-ons"), new Customization("Only Sweet Water", 0.0, "Preferences")));
                } else if (name.contains("chole")) {
                     food.setDescription("Spicy, robust Punjabi chickpea curry served with fluffy fried bhaturas.");
                     food.setIngredients(Arrays.asList("Kabuli Chana (Chickpeas)", "Bhatura Dough", "Onion-Tomato Gravy", "Indian Spices", "Green Chillies"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Bhatura", 40.0, "Bread")));
                } else if (name.contains("rice") || name.contains("schezwan")) {
                     food.setDescription("Fiery wok-tossed rice with crunchy vegetables and bold Schezwan sauce.");
                     food.setIngredients(Arrays.asList("Basmati Rice", "Schezwan Sauce", "Carrots & Beans", "Spring Onions", "Soy Sauce"));
                     food.setCustomizations(Arrays.asList(new Customization("Add Manchurian Gravy", 90.0, "Sides")));
                } else if (name.contains("sandwhich") || name.contains("sandwich")) {
                     food.setDescription("A classic, triple-layered grilled sandwich loaded with veggies and cheese.");
                     food.setIngredients(Arrays.asList("Sandwich Bread", "Amul Butter", "Cheese Slices", "Tomato & Cucumber", "Mint Chutney"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Cheese", 30.0, "Toppings"), new Customization("Grill it", 0.0, "Cooking")));
                } else if (name.contains("fries")) {
                     food.setDescription("Crispy, golden french fries salted to perfection.");
                     food.setIngredients(Arrays.asList("Potatoes", "Refined Oil", "Sea Salt"));
                     food.setCustomizations(Arrays.asList(new Customization("Peri Peri Seasoning", 20.0, "Toppings"), new Customization("Cheese Dip", 30.0, "Dips")));
                } else {
                     food.setDescription("A delicious, hand-crafted specialty made just for you.");
                     food.setIngredients(Arrays.asList("Fresh Base Ingredients", "House Secret Spices", "Garnish"));
                     food.setCustomizations(Arrays.asList(new Customization("Extra Portion", 50.0, "Size")));
                }
            }

            if (updated) {
                mongoTemplate.save(food);
                System.out.println("Backfilled: " + food.getName());
            }
        }
        System.out.println("====== FOOD DATA BACKFILL COMPLETE ======");
    }
}
