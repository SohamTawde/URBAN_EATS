package com.Javadine.service;

import com.Javadine.model.User;
import com.Javadine.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
public class UserService {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;

    private final org.springframework.data.mongodb.core.MongoTemplate mongo;
    public UserService(UserRepository userRepo, PasswordEncoder passwordEncoder, org.springframework.data.mongodb.core.MongoTemplate mongo) {
        this.mongo=mongo;
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }

    public Optional<User> findByEmail(String email) {
        return userRepo.findByEmail(email);
    }

    public User registerUser(User user) {
        if (userRepo.findByEmail(user.getEmail()).isPresent()) {
            throw new RuntimeException("Email already exists");
        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        // Force role to USER — never trust client-supplied role
        user.setRole("USER");
        return userRepo.save(user);
    }
    public void updatePassword(String userId, String rawNewPassword) {
        var query = org.springframework.data.mongodb.core.query.Query.query(
                org.springframework.data.mongodb.core.query.Criteria.where("_id").is(userId));
        var update = new org.springframework.data.mongodb.core.query.Update()
                .set("password",passwordEncoder.encode(rawNewPassword));
        if (mongo.updateFirst(query,update,User.class).getMatchedCount()!=1)
            throw new IllegalStateException("Account unavailable");
    }
}
