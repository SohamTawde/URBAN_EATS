package com.Javadine.controller;
import com.Javadine.model.Inventory;
import com.Javadine.repository.InventoryRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    @Autowired private InventoryRepository repo;
    
    @GetMapping
    public List<Inventory> getAll() {
        if(repo.count() == 0) { // Default Seeding logic for AI tracking
            repo.save(new Inventory("Cheese", 45000.0, "g", 2000.0));
            repo.save(new Inventory("Chicken", 25000.0, "g", 5000.0));
            repo.save(new Inventory("Tomatoes", 10000.0, "g", 1000.0));
            repo.save(new Inventory("Flour", 100000.0, "g", 5000.0));
            repo.save(new Inventory("Vegetables", 12000.0, "g", 2000.0));
        }
        return repo.findAll();
    }
    
    @PostMapping
    public Inventory update(@RequestBody Inventory inv) {
        return repo.save(inv);
    }
}
