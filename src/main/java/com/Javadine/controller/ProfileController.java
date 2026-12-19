package com.Javadine.controller;

import com.Javadine.model.User;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final MongoTemplate mongo;

    public ProfileController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public record Details(String name, String email, String phone, String deliveryAddress) {}
    public record Changes(String name, String phone, String deliveryAddress) {}

    private Query account(Principal principal) {
        if (principal == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return Query.query(Criteria.where("email").is(principal.getName()));
    }

    private Details details(User user) {
        if (user == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return new Details(user.getName(), user.getEmail(), user.getPhone(), user.getDeliveryAddress());
    }

    @GetMapping
    public Details read(Principal principal) {
        return details(mongo.findOne(account(principal), User.class));
    }

    @PutMapping
    public Details save(Principal principal, @RequestBody Changes changes) {
        String name = changes.name() == null ? "" : changes.name().strip();
        String phone = changes.phone() == null ? "" : changes.phone().strip();
        String address = changes.deliveryAddress() == null ? "" : changes.deliveryAddress().strip();
        if (name.isBlank() || name.length() > 80 || name.matches("(?s).*\\p{Cntrl}.*")
                || name.matches("(?s).*[<>].*") || address.length() > 300
                || (!phone.isEmpty() && (!phone.matches("\\+?[0-9() -]{7,25}")
                || !phone.replaceAll("\\D", "").matches("\\d{7,15}")))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid profile details");
        }
        Update update = new Update().set("name", name).set("phone", phone).set("deliveryAddress", address);
        return details(mongo.findAndModify(account(principal), update,
                FindAndModifyOptions.options().returnNew(true), User.class));
    }
}
