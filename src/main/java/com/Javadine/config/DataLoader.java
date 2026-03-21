package com.Javadine.config;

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
                    create("Margherita Pizza", "Pizza", 299, 4.7, 30, true, "/assets/margherita-pizza.jpeg"),
                    create("Classic Burger", "Burgers", 199, 4.5, 20, false, "/assets/classic-burger.jpeg"),
                    create("Creamy Alfredo", "Pasta", 249, 4.3, 25, true, "/assets/creamy-alfredo.jpeg"),
                    create("Fudge Brownie", "Desserts", 159, 4.5, 15, true, "/assets/fudge-brownie.jpeg"));
            repo.saveAll(initial);
            System.out.println("Seeded foods: " + initial.size());
        }

        // Seed Default Owner
        if (userRepo.findByEmail("owner@urbaneats.com").isEmpty()) {
            com.Javadine.model.User owner = new com.Javadine.model.User();
            owner.setName("Urban Eats Owner");
            owner.setEmail("owner@urbaneats.com");
            owner.setPassword(passwordEncoder.encode("owner123"));
            owner.setRole("OWNER");
            owner.setEmailVerified(true);
            userRepo.save(owner);
            System.out.println("Seeded default owner: owner@urbaneats.com");
        }
    }

    private Food create(String name, String category, double price, double rating, int eta, boolean veg, String img) {
        Food f = new Food();
        f.setName(name);
        f.setCategory(category);
        f.setPrice(price);
        f.setRating(rating);
        f.setEta(eta);
        f.setVeg(veg);
        f.setImg(img);
        return f;
    }
}
