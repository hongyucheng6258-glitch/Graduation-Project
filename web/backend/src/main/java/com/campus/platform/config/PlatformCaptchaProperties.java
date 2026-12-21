package com.campus.platform.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * 登录验证码配置：platform.captcha.*
 */
@ConfigurationProperties(prefix = "platform.captcha")
public record PlatformCaptchaProperties(
        @DefaultValue("true") boolean enabled,
        @DefaultValue("300") long expireSeconds,
        @DefaultValue("0.5") double mathRatio) {

    public PlatformCaptchaProperties {
        if (mathRatio < 0 || mathRatio > 1) {
            throw new IllegalArgumentException("验证码运算模式比例须在 0 至 1 之间");
        }
        if (expireSeconds <= 0) {
            throw new IllegalArgumentException("验证码有效期必须大于 0 秒");
        }
    }
}