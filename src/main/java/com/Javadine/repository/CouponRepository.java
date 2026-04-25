package com.Javadine.repository;

import com.Javadine.model.Coupon;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CouponRepository extends MongoRepository<Coupon, String> {
    List<Coupon> findByIsActiveTrue();
    Coupon findByCodeIgnoreCase(String code);
}
