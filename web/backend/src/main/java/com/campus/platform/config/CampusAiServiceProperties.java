package com.campus.platform.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Python 检索服务（web/ai-service）配置：campus.ai-service.*
 */
@ConfigurationProperties(prefix = "campus.ai-service")
public record CampusAiServiceProperties(
        @DefaultValue("http://ai-service:8000") String url,
        @DefaultValue("") String token,
        @DefaultValue("25000") long searchTimeoutMs,
        @DefaultValue("120000") long indexTimeoutMs) {

    public CampusAiServiceProperties {
        if (searchTimeoutMs <= 0 || indexTimeoutMs <= 0) {
            throw new IllegalArgumentException("Python 检索服务超时时间必须大于 0");
        }
    }
}