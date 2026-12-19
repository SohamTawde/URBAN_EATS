package com.Javadine.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.HashMap;
import org.springframework.web.filter.OncePerRequestFilter;

final class ApiGuard extends OncePerRequestFilter {
    private final HashMap<String,Integer> counts = new HashMap<>();
    private long window;

    private synchronized boolean allow(String key, int limit) {
        long minute = System.currentTimeMillis()/60000;
        if (minute != window) { counts.clear(); window = minute; }
        if (counts.size() >= 8192 && !counts.containsKey(key)) return false;
        return counts.merge(key,1,Integer::sum) <= limit;
    }

    @Override protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");
        res.setHeader("Content-Security-Policy","base-uri 'self'; object-src 'none'; frame-ancestors 'self'");
        String path = req.getServletPath();
        if (!path.startsWith("/api/")) { chain.doFilter(req,res); return; }
        res.setHeader("Cache-Control","no-store");
        boolean auth = path.startsWith("/api/auth/");
        boolean read = req.getMethod().equals("GET");
        String group = auth ? "auth" : read ? "read" : "write";
        try {
            if (!allow(group + req.getRemoteAddr(), auth ? 20 : read ? 600 : 120)) {
                res.setHeader("Retry-After","60");
                res.setStatus(429);
                res.setContentType("application/json");
                res.getWriter().write("{\"message\":\"Try again in a minute.\"}");
                return;
            }
            if (req.getContentLengthLong() > ((path.equals("/api/images/upload") || path.equals("/api/jobs/apply")) ? 6000000 : 262144)) {
                res.setStatus(413);
                return;
            }
            chain.doFilter(req,res);
        } finally {
            if (!read || res.getStatus() >= 400)
                logger.info("api group=" + group + " status=" + res.getStatus());
        }
    }
}
