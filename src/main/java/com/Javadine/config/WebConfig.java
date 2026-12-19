package com.Javadine.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@EnableAsync
public class WebConfig implements WebMvcConfigurer {

    @Bean
    public RestTemplate restTemplate() {
        return new RestTemplate();
    }

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        // Optional hand-off for installations retaining the original Spring port.
        // Leave unset to keep every existing Spring route in place.
        String origin = System.getenv("URBAN_WEB_ORIGIN");
        if (origin != null && !origin.isBlank()) {
            java.net.URI uri = java.net.URI.create(origin.trim());
            if (uri.getHost() == null || uri.getUserInfo() != null || uri.getQuery() != null
                    || uri.getFragment() != null || !uri.getPath().matches("/?")
                    || !("https".equals(uri.getScheme()) || ("http".equals(uri.getScheme())
                    && ("127.0.0.1".equals(uri.getHost()) || "localhost".equals(uri.getHost()))))) {
                throw new IllegalArgumentException("URBAN_WEB_ORIGIN must be an HTTPS or local HTTP origin");
            }
            String live = uri.getScheme() + "://" + uri.getRawAuthority();
            registry.addRedirectViewController("/", live + "/");
            registry.addRedirectViewController("/landing.html", live + "/");
            registry.addRedirectViewController("/index.html", live + "/home.html");
            registry.addRedirectViewController("/owner.html", live + "/owner/");
            registry.addRedirectViewController("/waiter.html", live + "/waiter/");
            return;
        }
        registry.addViewController("/").setViewName("forward:/landing.html");
    }
}
