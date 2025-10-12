package com.Javadine.service;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class FoodServiceImp1 implements FoodService {

    private final FoodRepository repo;

    public FoodServiceImp1(FoodRepository repo) {
        this.repo = repo;
    }

    @Override
    public List<Food> listAll() {
        return repo.findAll();
    }

    // optional helper
    public Optional<Food> getById(String id) {
        return repo.findById(id);
    }

    @Override
    public Food create(Food food) {
        // ensure it's treated as new
        food.setId(null);
        return repo.save(food);
    }

    @Override
    public Food update(String id, Food food) {
        return repo.findById(id).map(existing -> {
            existing.setName(food.getName());
            existing.setCategory(food.getCategory());
            existing.setPrice(food.getPrice());
            existing.setRating(food.getRating());
            existing.setEta(food.getEta());
            existing.setVeg(food.isVeg());
            existing.setImg(food.getImg());
            return repo.save(existing);
        }).orElseGet(() -> {
            food.setId(id);
            return repo.save(food);
        });
    }

    @Override
    public void delete(String id) {
        repo.deleteById(id);
    }
}
