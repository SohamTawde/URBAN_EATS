package com.Javadine.service;

import com.Javadine.model.Food;
import java.util.List;
import java.util.Optional;

public interface FoodService {
    List<Food> listAll();
    Optional<Food> getById(String id);
    Food create(Food food);
    Food update(String id, Food food);
    void delete(String id);
}
