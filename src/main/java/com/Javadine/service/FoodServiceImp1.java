package com.Javadine.service;

import com.Javadine.model.Food;
import com.Javadine.repository.FoodRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class FoodServiceImp1 implements FoodService {

    private final FoodRepository repo;
    private final ImageDownloaderService imageDownloader;

    public FoodServiceImp1(FoodRepository repo, ImageDownloaderService imageDownloader) {
        this.repo = repo;
        this.imageDownloader = imageDownloader;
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
        
        // Handle image downloading if URL
        if (food.getImg() != null) {
            food.setImg(imageDownloader.downloadImage(food.getImg()));
        }
        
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
            
            // Handle image downloading if URL changed or is new URL
            if (food.getImg() != null && !food.getImg().equals(existing.getImg())) {
                existing.setImg(imageDownloader.downloadImage(food.getImg()));
            } else if (food.getImg() != null) {
                existing.setImg(food.getImg());
            }
            
            return repo.save(existing);
        }).orElseGet(() -> {
            food.setId(id);
            if (food.getImg() != null) {
                food.setImg(imageDownloader.downloadImage(food.getImg()));
            }
            return repo.save(food);
        });
    }

    @Override
    public void delete(String id) {
        repo.deleteById(id);
    }
}
