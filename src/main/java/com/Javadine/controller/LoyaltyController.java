package com.Javadine.controller;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Map;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;

@RestController
@RequestMapping("/api/loyalty")
public class LoyaltyController {

    private final UserRepository userRepo;

    private final MongoTemplate mongo;
    public LoyaltyController(UserRepository userRepo, MongoTemplate mongo) {
        this.mongo=mongo;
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
        mongo.updateFirst(Query.query(Criteria.where("email").is(email)),
            new Update().inc("loyaltyCoins",coins),User.class);
    }

    public boolean deductCoins(String email, int coins) {
        return coins>0 && mongo.updateFirst(
            Query.query(Criteria.where("email").is(email).and("loyaltyCoins").gte(coins)),
            new Update().inc("loyaltyCoins",-coins),User.class).getModifiedCount()==1;
    }
}
