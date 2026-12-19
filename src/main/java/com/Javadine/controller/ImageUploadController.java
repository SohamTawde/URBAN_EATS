package com.Javadine.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestController
@RequestMapping("/api/images")
public class ImageUploadController {

    private static final Logger log = LoggerFactory.getLogger(ImageUploadController.class);

    // Allowed image MIME types
    private static final Set<String> ALLOWED_TYPES = Set.of(
            "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"
    );

    // Max file size: 5MB
    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;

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

        // Validate file type
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_TYPES.contains(contentType)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Invalid file type. Allowed: JPEG, PNG, GIF or WebP"
            ));
        }

        // Validate file size
        if (file.getSize() > MAX_FILE_SIZE) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "File too large. Maximum size is 5MB"
            ));
        }

        String ext;
        try (var stream = file.getInputStream()) {
            ext = com.Javadine.service.ImageDownloaderService.extension(stream.readNBytes(12));
        } catch (IOException e) {
            ext = null;
        }
        if (ext == null) return ResponseEntity.badRequest().body(Map.of("message","Use JPEG, PNG, GIF or WebP."));
        var filename = UUID.randomUUID().toString() + ext;

        Path target = uploadsDir.resolve(filename).normalize();

        // Prevent path traversal — ensure target stays within uploadsDir
        if (!target.startsWith(uploadsDir)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid file path"));
        }

        try {
            // save file
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            // public path that the client can use
            String publicPath = "/assets/uploads/" + filename;
            return ResponseEntity.ok(Map.of("path", publicPath));
        } catch (IOException e) {
            log.error("Failed to save uploaded file", e);
            return ResponseEntity.status(500).body(Map.of("message", "Failed to save file"));
        }
    }
}
