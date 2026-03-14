package com.Javadine.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class ImageDownloaderService {
    private static final Logger log = LoggerFactory.getLogger(ImageDownloaderService.class);
    private final Path uploadsDir = Paths.get("src/main/resources/static/assets/uploads");
    private final RestTemplate restTemplate = new RestTemplate();

    public ImageDownloaderService() {
        try {
            if (!Files.exists(uploadsDir)) {
                Files.createDirectories(uploadsDir);
            }
        } catch (Exception e) {
            log.error("Could not create uploads directory", e);
        }
    }

    /**
     * Downloads an image from a URL and saves it locally.
     * Returns the local public path.
     */
    public String downloadImage(String url) {
        if (url == null || !url.startsWith("http")) {
            return url;
        }

        try {
            log.info("Downloading external image: {}", url);
            
            // Generate unique filename
            String ext = ".jpg"; // Default extension
            if (url.contains(".")) {
                String potentialExt = url.substring(url.lastIndexOf(".")).toLowerCase();
                if (potentialExt.matches("\\.(jpg|jpeg|png|gif|webp|svg)")) {
                    ext = potentialExt;
                }
            }
            
            String filename = UUID.randomUUID().toString() + ext;
            Path targetPath = uploadsDir.resolve(filename);

            // Fetch image bytes
            byte[] imageBytes = restTemplate.getForObject(url, byte[].class);
            if (imageBytes != null) {
                Files.write(targetPath, imageBytes);
                String publicPath = "/assets/uploads/" + filename;
                log.info("External image saved to: {}", publicPath);
                return publicPath;
            }
            
            return url; // Fallback to original URL if download fails
        } catch (Exception e) {
            log.error("Failed to download image from {}: {}", url, e.getMessage());
            return url; // Fallback
        }
    }
}
