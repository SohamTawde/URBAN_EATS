// src/main/java/com/Javadine/service/MenuService.java
package com.Javadine.service;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class MenuService {
    private final FoodRepository foodRepo;

    public MenuService(FoodRepository foodRepo) {
        this.foodRepo = foodRepo;
    }

    public List<Food> getAllFoods() {
        return foodRepo.findAll();
    }
}
