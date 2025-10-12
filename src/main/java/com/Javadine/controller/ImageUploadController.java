package com.Javadine.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/images")
public class ImageUploadController {

    // relative to project: src/main/resources/static/assets/uploads
    private final Path uploadsDir = Paths.get("src/main/resources/static/assets/uploads");

    public ImageUploadController() throws IOException {
        if (!Files.exists(uploadsDir)) {
            Files.createDirectories(uploadsDir);
        }
    }

    // only owners (or admin) can upload
    @PreAuthorize("hasRole('OWNER') or hasRole('ADMIN')")
    @PostMapping("/upload")
    public ResponseEntity<?> upload(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "No file uploaded"));
        }

        // sanitize filename and create unique name
        var original = StringUtils.cleanPath(file.getOriginalFilename());
        var extIndex = original.lastIndexOf('.');
        var ext = extIndex >= 0 ? original.substring(extIndex) : "";
        var filename = UUID.randomUUID().toString() + ext;

        Path target = uploadsDir.resolve(filename);
        try {
            // save file
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            // public path that the client can use
            String publicPath = "/assets/uploads/" + filename;
            return ResponseEntity.ok(Map.of("path", publicPath));
        } catch (IOException e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("message", "Failed to save file"));
        }
    }
}
