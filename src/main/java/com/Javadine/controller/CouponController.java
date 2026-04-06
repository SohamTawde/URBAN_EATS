package com.Javadine.controller;
import com.Javadine.model.Coupon;
import com.Javadine.repository.CouponRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/coupons")
public class CouponController {
    @Autowired private CouponRepository repo;
    
    @GetMapping
    public List<Coupon> getAll() {
        return repo.findAll();
    }
    
    @PostMapping
    public Coupon create(@RequestBody Coupon c) {
        c.setCode(c.getCode().toUpperCase().replaceAll("\\s+", ""));
        return repo.save(c);
    }
    
    @DeleteMapping("/{id}")
    public void delete(@PathVariable String id) {
        repo.deleteById(id);
    }
}
