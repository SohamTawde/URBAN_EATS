package com.Javadine.controller;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/owner")
public class OwnerController {

    private final FoodRepository foodRepository;

    public OwnerController(FoodRepository foodRepository) {
        this.foodRepository = foodRepository;
    }

    // ✅ Only owners can access this endpoint
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping("/menu")
    public List<Food> getAllMenuItems() {
        return foodRepository.findAll();
    }

    // ✅ Add a new food item
    @PreAuthorize("hasRole('OWNER')")
    @PostMapping("/menu")
    public Food addMenuItem(@RequestBody Food food) {
        return foodRepository.save(food);
    }

    // ✅ Update an existing food item
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/menu/{id}")
    public Food updateMenuItem(@PathVariable String id, @RequestBody Food food) {
        food.setId(id);
        return foodRepository.save(food);
    }

    // ✅ Delete a food item
    @PreAuthorize("hasRole('OWNER')")
    @DeleteMapping("/menu/{id}")
    public void deleteMenuItem(@PathVariable String id) {
        foodRepository.deleteById(id);
    }
}
