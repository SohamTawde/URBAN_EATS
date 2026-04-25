package com.Javadine.controller;

import com.Javadine.model.Coupon;
import com.Javadine.repository.CouponRepository;
import com.Javadine.repository.OrderRepository;
import com.Javadine.security.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/coupons")
public class CouponController {

    private final CouponRepository couponRepository;
    private final OrderRepository orderRepository;
    private final JwtUtil jwtUtil;

    public CouponController(CouponRepository couponRepository, OrderRepository orderRepository, JwtUtil jwtUtil) {
        this.couponRepository = couponRepository;
        this.orderRepository = orderRepository;
        this.jwtUtil = jwtUtil;
    }

    // Owner creates or updates a coupon
    @PreAuthorize("hasRole('OWNER')")
    @PostMapping
    public ResponseEntity<?> saveCoupon(@RequestBody Coupon coupon) {
        if (coupon.getCode() != null) {
            coupon.setCode(coupon.getCode().toUpperCase().trim());
        }
        Coupon saved = couponRepository.save(coupon);
        return ResponseEntity.ok(saved);
    }

    // Owner views all coupons
    @PreAuthorize("hasRole('OWNER')")
    @GetMapping
    public ResponseEntity<List<Coupon>> getAllCoupons() {
        return ResponseEntity.ok(couponRepository.findAll());
    }

    // Customer views active coupons available to them
    @GetMapping("/active")
    public ResponseEntity<List<Coupon>> getActiveCoupons(Principal principal) {
        String email = principal.getName();
        long orderCount = orderRepository.countByUserEmail(email);
        boolean isNewUser = (orderCount == 0);

        List<Coupon> activeCoupons = couponRepository.findByIsActiveTrue();
        
        List<Coupon> applicableCoupons = activeCoupons.stream().filter(c -> {
            if ("NEW_USERS".equalsIgnoreCase(c.getTargetUsers())) {
                return isNewUser;
            }
            return true;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(applicableCoupons);
    }

    // Validate a coupon for the customer cart
    @PostMapping("/validate/{code}")
    public ResponseEntity<?> validateCoupon(@PathVariable String code, @RequestBody Map<String, Double> body, Principal principal) {
        String email = principal.getName();
        double cartTotal = body.getOrDefault("cartTotal", 0.0);

        Coupon coupon = couponRepository.findByCodeIgnoreCase(code.trim());
        if (coupon == null || !coupon.isActive()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid or inactive coupon."));
        }

        if (cartTotal < coupon.getMinCartValue()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Minimum cart value for this coupon is ₹" + coupon.getMinCartValue()));
        }

        long orderCount = orderRepository.countByUserEmail(email);
        if ("NEW_USERS".equalsIgnoreCase(coupon.getTargetUsers()) && orderCount > 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "This coupon is only for new users."));
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "code", coupon.getCode(),
                "discountValue", coupon.getDiscountValue(),
                "message", "Coupon applied successfully!"
        ));
    }
}
