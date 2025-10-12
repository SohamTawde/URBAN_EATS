
package com.Javadine.config;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DataLoader implements CommandLineRunner {
    private final FoodRepository repo;

    public DataLoader(FoodRepository repo) {
        this.repo = repo;
    }

    @Override
    public void run(String... args) throws Exception {
        if (repo.count() == 0) {
            List<Food> initial = List.of(
                    create("Margherita Pizza", "Pizza", 299, 4.7, 30, true, "/assets/margherita-pizza.jpeg"),
                    create("Classic Burger", "Burgers", 199, 4.5, 20, false, "/assets/classic-burger.jpeg"),
                    create("Creamy Alfredo", "Pasta", 249, 4.3, 25, true, "/assets/creamy-alfredo.jpeg"),
                    create("Fudge Brownie", "Desserts", 159, 4.5, 15, true, "/assets/fudge-brownie.jpeg")
            );
            repo.saveAll(initial);
            System.out.println("Seeded foods: " + initial.size());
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
