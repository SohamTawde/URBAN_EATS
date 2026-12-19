package com.Javadine.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;


import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class ImageDownloaderService {
    private static final Logger log = LoggerFactory.getLogger(ImageDownloaderService.class);
    private final Path uploadsDir = Paths.get("src/main/resources/static/assets/uploads");


    public ImageDownloaderService() {
        try {
            if (!Files.exists(uploadsDir)) {
                Files.createDirectories(uploadsDir);
            }
        } catch (Exception e) {
            log.error("Could not create uploads directory", e);
        }
    }

    public static String extension(byte[] bytes) {
        if (bytes.length<12) return null;
        String hex = java.util.HexFormat.of().formatHex(bytes,0,12);
        if (hex.startsWith("ffd8ff")) return ".jpg";
        if (hex.startsWith("89504e470d0a1a0a")) return ".png";
        if (hex.startsWith("474946383761") || hex.startsWith("474946383961")) return ".gif";
        if (hex.startsWith("52494646") && hex.endsWith("57454250")) return ".webp";
        return null;
    }

    // Preserve other HTTPS images as links. Only cache from trusted public CDNs.
    public String downloadImage(String url) {
        if (url == null || !url.startsWith("http")) return url;
        try {
            var uri=java.net.URI.create(url);
            if (!"https".equals(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null) return null;
            if (uri.getPort()!=-1 || !java.util.Set.of("images.unsplash.com","images.pexels.com").contains(uri.getHost()))
                return url;
            var conn=(javax.net.ssl.HttpsURLConnection)uri.toURL().openConnection();
            conn.setConnectTimeout(3000);
            conn.setReadTimeout(5000);
            conn.setInstanceFollowRedirects(false);
            try {
                if (conn.getResponseCode()!=200) return url;
                try (var stream=conn.getInputStream()) {
                    byte[] data=stream.readNBytes(5242881);
                    String ext=extension(data);
                    if (data.length>5242880 || ext==null) return url;
                    String file=UUID.randomUUID().toString()+ext;
                    Files.write(uploadsDir.resolve(file),data,java.nio.file.StandardOpenOption.CREATE_NEW);
                    return "/assets/uploads/"+file;
                }
            } finally { conn.disconnect(); }
        } catch (IllegalArgumentException badUrl) { return null; }
        catch (java.io.IOException e) { log.warn("Image cache unavailable"); return url; }
    }
}
