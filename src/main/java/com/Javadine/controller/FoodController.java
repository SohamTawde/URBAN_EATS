package com.Javadine.controller;

import com.Javadine.model.Food;
import com.Javadine.service.FoodService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/menu")
public class FoodController {

    private final FoodService foodService;

    public FoodController(FoodService foodService) {
        this.foodService = foodService;
    }

    // Public: list menu
    @GetMapping
    public ResponseEntity<List<Food>> listMenu() {
        return ResponseEntity.ok(foodService.listAll()); // <-- calls listAll()
    }

    // Owner only: add new food
    @PreAuthorize("hasRole('OWNER')")
    @PostMapping
    public ResponseEntity<Food> addFood(@RequestBody Food food) {
        Food saved = foodService.create(food); // <-- calls create(Food)
        return ResponseEntity.ok(saved);
    }

    // Owner only: update
    @PreAuthorize("hasRole('OWNER')")
    @PutMapping("/{id}")
    public ResponseEntity<Food> updateFood(@PathVariable String id, @RequestBody Food food) {
        Food updated = foodService.update(id, food); // <-- calls update(String, Food)
        return ResponseEntity.ok(updated);
    }

    // Owner only: delete
    @PreAuthorize("hasRole('OWNER')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteFood(@PathVariable String id) {
        foodService.delete(id); // <-- calls delete(String)
        return ResponseEntity.noContent().build();
    }
}
