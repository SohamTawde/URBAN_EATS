package com.Javadine.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "users")
public class User {
    @Id
    private String id;

    private String name;

    private String email;

    private String password;

    /**
     * Role of the user.
     * Expected values: "ROLE_USER", "ROLE_OWNER", "ROLE_ADMIN"
     */
    private String role = "ROLE_USER"; // default role
}
