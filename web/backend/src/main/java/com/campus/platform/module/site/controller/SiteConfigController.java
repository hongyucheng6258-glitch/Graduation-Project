package com.campus.platform.module.site.controller;

import com.campus.platform.common.Result;
import com.campus.platform.config.SystemConfigHolder;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 公开的站点配置接口（无需登录），供前端获取站点名称、标语、维护状态等。
 */
@RestController
@RequestMapping("/api/site")
@RequiredArgsConstructor
public class SiteConfigController {

    private final SystemConfigHolder systemConfigHolder;

    @GetMapping("/config")
    public Result<Map<String, Object>> config() {
        // 一次请求只读取一次配置快照，避免 4 次重复的 Redis 往返
        var snapshot = systemConfigHolder.snapshot();
        return Result.ok(Map.of(
                "siteName", valueOrDefault(systemConfigHolder.resolve(snapshot, "site_name")),
                "siteSlogan", valueOrDefault(systemConfigHolder.resolve(snapshot, "site_slogan")),
                "maintenance", systemConfigHolder.resolveBool(snapshot, "maintenance_mode"),
                "registerEnabled", systemConfigHolder.resolveBool(snapshot, "register_enabled")
        ));
    }

    private static String valueOrDefault(String value) {
        return value == null ? "" : value;
    }
}
