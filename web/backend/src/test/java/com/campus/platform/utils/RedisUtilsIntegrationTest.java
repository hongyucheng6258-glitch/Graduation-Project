package com.campus.platform.utils;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@EnabledIfEnvironmentVariable(named = "CACHE_TEST_REDIS_PORT", matches = "[0-9]+")
class RedisUtilsIntegrationTest {
    private LettuceConnectionFactory connection;
    private RedisTemplate<String, Object> template;
    private RedisUtils redisUtils;
    private final String key = "incr-test:" + UUID.randomUUID();

    @BeforeEach
    void connect() {
        var address = new RedisStandaloneConfiguration("127.0.0.1",
                Integer.parseInt(System.getenv("CACHE_TEST_REDIS_PORT")));
        connection = new LettuceConnectionFactory(address);
        connection.afterPropertiesSet();
        template = new RedisTemplate<>();
        template.setConnectionFactory(connection);
        template.setKeySerializer(new StringRedisSerializer());
        template.setValueSerializer(new GenericJackson2JsonRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());
        template.setHashValueSerializer(new GenericJackson2JsonRedisSerializer());
        template.afterPropertiesSet();
        redisUtils = new RedisUtils(template);
    }

    @AfterEach
    void disconnect() {
        template.delete(key);
        connection.destroy();
    }

    @Test
    void firstIncrementSetsPositiveTtl() {
        assertThat(redisUtils.incr(key, 1, TimeUnit.DAYS)).isEqualTo(1L);
        assertThat(redisUtils.incr(key, 1, TimeUnit.DAYS)).isEqualTo(2L);
        Long ttlSeconds = template.getExpire(key, TimeUnit.SECONDS);
        assertThat(ttlSeconds).isBetween(86_390L, 86_400L);
    }

    @Test
    void concurrentFirstIncrementsNeverLeaveKeyWithoutTtl() throws Exception {
        int threads = 8;
        var start = new CountDownLatch(1);
        var done = new CountDownLatch(threads);
        var error = new AtomicReference<Throwable>();
        var executor = Executors.newFixedThreadPool(threads);
        try {
            for (int i = 0; i < threads; i++) {
                executor.submit(() -> {
                    try {
                        start.await();
                        redisUtils.incr(key, 1, TimeUnit.DAYS);
                    } catch (Throwable t) {
                        error.compareAndSet(null, t);
                    } finally {
                        done.countDown();
                    }
                });
            }
            start.countDown();
            assertThat(done.await(5, TimeUnit.SECONDS)).isTrue();
            assertThat(error.get()).isNull();
            Long ttlSeconds = template.getExpire(key, TimeUnit.SECONDS);
            assertThat(ttlSeconds).isBetween(86_390L, 86_400L);
            assertThat(template.opsForValue().get(key)).isNotNull();
        } finally {
            executor.shutdownNow();
        }
    }
}
