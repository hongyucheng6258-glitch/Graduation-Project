package com.campus.platform.config;

import okhttp3.OkHttpClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * HTTP 客户端配置：全应用共享一个 OkHttpClient（统一的连接池、调度线程池与优雅关闭）。
 *
 * <p>各调用方需要不同的超时/重试/重定向策略时，不要 new 新的客户端，
 * 而是通过 {@code okHttpClient.newBuilder()...build()} 派生——派生实例与原实例共享连接池，
 * 只覆盖需要调整的那几项（这是 OkHttp 官方推荐的做法）。
 */
@Configuration(proxyBeanMethods = false)
public class HttpClientConfig {

    @Bean
    public OkHttpClient okHttpClient() {
        return new OkHttpClient.Builder()
                .followRedirects(false)
                .followSslRedirects(false)
                .build();
    }
}