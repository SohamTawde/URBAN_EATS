package com.Javadine.controller;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Map;

@RestController
@RequestMapping("/api/loyalty")
public class LoyaltyController {

    private final UserRepository userRepo;

    public LoyaltyController(UserRepository userRepo) {
        this.userRepo = userRepo;
    }

    /**
     * GET /api/loyalty/coins
     * Returns the logged-in user's current loyalty coin balance.
     */
    @GetMapping("/coins")
    public ResponseEntity<?> getCoins(Principal principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Not authenticated"));
        }
        return userRepo.findByEmail(principal.getName())
                .map(user -> ResponseEntity.ok(Map.of("coins", user.getLoyaltyCoins())))
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Coin earning logic (called internally from OrderController after order is placed).
     * Rules:
     *  - orderTotal < 100  → 20 coins
     *  - orderTotal >= 100 → floor(orderTotal * 0.5) coins  (₹100→50, ₹200→100, etc.)
     */
    public static int calculateCoinsEarned(double orderTotal) {
        if (orderTotal < 100) {
            return 20;
        }
        return (int) Math.floor(orderTotal * 0.5);
    }

    /**
     * Award coins to a user. Called by OrderController after a successful order.
     */
    public void awardCoins(String email, int coins) {
        userRepo.findByEmail(email).ifPresent(user -> {
            user.setLoyaltyCoins(user.getLoyaltyCoins() + coins);
            userRepo.save(user);
        });
    }

    /**
     * Deduct coins from a user. Called by OrderController when user redeems coins at checkout.
     * Returns false if user does not have enough coins.
     */
    public boolean deductCoins(String email, int coins) {
        var userOpt = userRepo.findByEmail(email);
        if (userOpt.isEmpty()) return false;
        User user = userOpt.get();
        if (user.getLoyaltyCoins() < coins) return false;
        user.setLoyaltyCoins(user.getLoyaltyCoins() - coins);
        userRepo.save(user);
        return true;
    }
}
