package com.Javadine.config;

import com.Javadine.model.Customization;
import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DataLoader implements CommandLineRunner {
    private final FoodRepository repo;
    private final com.Javadine.repository.UserRepository userRepo;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    public DataLoader(FoodRepository repo, com.Javadine.repository.UserRepository userRepo, org.springframework.security.crypto.password.PasswordEncoder passwordEncoder) {
        this.repo = repo;
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        // Seed Foods
        if (repo.count() == 0) {
            List<Food> initial = List.of(
                    createWithCustomizations("Margherita Pizza", "Pizza", 299, 4.7, 30, true, "/assets/margherita-pizza.jpeg",
                            List.of(
                                    new Customization("Thin Crust", 0, "Crust"),
                                    new Customization("Thick Crust", 20, "Crust"),
                                    new Customization("Stuffed Crust", 50, "Crust"),
                                    new Customization("Extra Cheese", 30, "Toppings"),
                                    new Customization("Olives", 20, "Toppings"),
                                    new Customization("Jalapeños", 15, "Toppings"),
                                    new Customization("Mushrooms", 25, "Toppings"),
                                    new Customization("Tomato Sauce", 0, "Sauce"),
                                    new Customization("Pesto Sauce", 30, "Sauce"),
                                    new Customization("BBQ Sauce", 20, "Sauce")
                            )),
                    createWithCustomizations("Classic Burger", "Burgers", 199, 4.5, 20, false, "/assets/classic-burger.jpeg",
                            List.of(
                                    new Customization("Single Patty", 0, "Size"),
                                    new Customization("Double Patty", 60, "Size"),
                                    new Customization("Extra Cheese Slice", 25, "Toppings"),
                                    new Customization("Caramelized Onions", 15, "Toppings"),
                                    new Customization("Pickles", 0, "Toppings"),
                                    new Customization("Jalapeños", 15, "Toppings"),
                                    new Customization("Ketchup", 0, "Sauce"),
                                    new Customization("Chipotle Mayo", 20, "Sauce"),
                                    new Customization("Mustard", 0, "Sauce"),
                                    new Customization("Make it a Meal (Fries + Drink)", 89, "Combo")
                            )),
                    createWithCustomizations("Creamy Alfredo", "Pasta", 249, 4.3, 25, true, "/assets/creamy-alfredo.jpeg",
                            List.of(
                                    new Customization("Regular Portion", 0, "Size"),
                                    new Customization("Large Portion", 50, "Size"),
                                    new Customization("Extra Alfredo Sauce", 25, "Extras"),
                                    new Customization("Grilled Mushrooms", 30, "Extras"),
                                    new Customization("Sun-dried Tomatoes", 25, "Extras"),
                                    new Customization("Chilli Flakes", 0, "Extras"),
                                    new Customization("Garlic Bread (side)", 49, "Sides")
                            )),
                    createWithCustomizations("Fudge Brownie", "Desserts", 159, 4.5, 15, true, "/assets/fudge-brownie.jpeg",
                            List.of(
                                    new Customization("With Vanilla Ice Cream", 49, "Add-ons"),
                                    new Customization("With Chocolate Sauce", 20, "Add-ons"),
                                    new Customization("With Caramel Sauce", 20, "Add-ons"),
                                    new Customization("Extra Brownie", 80, "Add-ons"),
                                    new Customization("Warm (Recommended)", 0, "Preference"),
                                    new Customization("Cold", 0, "Preference")
                            ))
            );
            repo.saveAll(initial);
            System.out.println("Seeded foods with customizations: " + initial.size());
        }

        // Seed Default Owner
        var owner = userRepo.findByEmail("removed-owner@example.invalid").orElseGet(com.Javadine.model.User::new);
        owner.setName("Urban Eats Owner");
        owner.setEmail("removed-owner@example.invalid");
        owner.setPassword(passwordEncoder.encode("REMOVED_DEMO_PASSWORD"));
        owner.setRole("OWNER");
        owner.setEmailVerified(true);
        userRepo.save(owner);
        System.out.println("Seeded/updated default owner: removed-owner@example.invalid");

        // Seed Default Manager
        var manager = userRepo.findByEmail("manager@urbaneats.com").orElseGet(com.Javadine.model.User::new);
        manager.setName("Restaurant Manager");
        manager.setEmail("manager@urbaneats.com");
        manager.setPassword(passwordEncoder.encode("manager123"));
        manager.setRole("MANAGER");
        manager.setEmailVerified(true);
        userRepo.save(manager);
        System.out.println("Seeded/updated default manager: manager@urbaneats.com");

        // Seed Default Waiter
        var waiter = userRepo.findByEmail("removed@example.invalid").orElseGet(com.Javadine.model.User::new);
        waiter.setName("Restaurant Waiter");
        waiter.setEmail("removed@example.invalid");
        waiter.setPassword(passwordEncoder.encode("waiter123"));
        waiter.setRole("WAITER");
        waiter.setEmailVerified(true);
        userRepo.save(waiter);
        System.out.println("Seeded/updated default waiter: removed@example.invalid");

        // Seed Default Kitchen Staff
        var kitchen = userRepo.findByEmail("kitchen@urbaneats.com").orElseGet(com.Javadine.model.User::new);
        kitchen.setName("Kitchen Staff");
        kitchen.setEmail("kitchen@urbaneats.com");
        kitchen.setPassword(passwordEncoder.encode("kitchen123"));
        kitchen.setRole("KITCHEN");
        kitchen.setEmailVerified(true);
        userRepo.save(kitchen);
        System.out.println("Seeded/updated default kitchen staff: kitchen@urbaneats.com");

        // Seed Default Customer User
        var customer = userRepo.findByEmail("customer@urbaneats.com").orElseGet(com.Javadine.model.User::new);
        customer.setName("Test Customer");
        customer.setEmail("customer@urbaneats.com");
        customer.setPassword(passwordEncoder.encode("customer123"));
        customer.setRole("USER");
        customer.setEmailVerified(true);
        userRepo.save(customer);
        System.out.println("Seeded/updated default customer: customer@urbaneats.com");
    }

    private Food createWithCustomizations(String name, String category, double price, double rating, int eta, boolean veg, String img, List<Customization> customizations) {
        Food f = new Food();
        f.setName(name);
        f.setCategory(category);
        f.setPrice(price);
        f.setRating(rating);
        f.setEta(eta);
        f.setVeg(veg);
        f.setImg(img);
        f.setCustomizations(customizations);
        return f;
    }
}

