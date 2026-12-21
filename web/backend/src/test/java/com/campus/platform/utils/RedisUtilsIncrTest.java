package com.campus.platform.utils;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.ReturnType;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RedisUtilsIncrTest {

    @Test
    void incrRunsIncrementAndExpireAsOneLuaEval() {
        RedisConnectionFactory factory = mock(RedisConnectionFactory.class);
        RedisConnection connection = mock(RedisConnection.class);
        when(factory.getConnection()).thenReturn(connection);
        when(connection.eval(any(byte[].class), eq(ReturnType.INTEGER), eq(1),
                any(byte[].class), any(byte[].class))).thenReturn(2L);

        RedisTemplate<String, Object> template = new RedisTemplate<>();
        template.setConnectionFactory(factory);
        template.setKeySerializer(new StringRedisSerializer());
        template.setValueSerializer(new GenericJackson2JsonRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());
        template.setHashValueSerializer(new GenericJackson2JsonRedisSerializer());
        template.afterPropertiesSet();

        Long value = new RedisUtils(template).incr("ai:rate:7:20261221", 1, TimeUnit.DAYS);

        assertThat(value).isEqualTo(2L);
        ArgumentCaptor<byte[]> script = ArgumentCaptor.forClass(byte[].class);
        ArgumentCaptor<byte[]> keyArg = ArgumentCaptor.forClass(byte[].class);
        ArgumentCaptor<byte[]> ttlArg = ArgumentCaptor.forClass(byte[].class);
        verify(connection).eval(script.capture(), eq(ReturnType.INTEGER), eq(1),
                keyArg.capture(), ttlArg.capture());
        String lua = new String(script.getValue(), StandardCharsets.UTF_8);
        assertThat(lua).contains("redis.call('INCR', KEYS[1])");
        assertThat(lua).contains("redis.call('PEXPIRE', KEYS[1], ARGV[1])");
        assertThat(new String(keyArg.getValue(), StandardCharsets.UTF_8)).isEqualTo("ai:rate:7:20261221");
        assertThat(new String(ttlArg.getValue(), StandardCharsets.UTF_8))
                .isEqualTo(String.valueOf(TimeUnit.DAYS.toMillis(1)));
    }
}
