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

    public UserService(UserRepository userRepo, PasswordEncoder passwordEncoder) {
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
        var opt = userRepo.findById(userId);
        if (opt.isEmpty()) {
            throw new RuntimeException("User not found");
        }
        User user = opt.get();
        user.setPassword(passwordEncoder.encode(rawNewPassword));
        userRepo.save(user);
    }

}
