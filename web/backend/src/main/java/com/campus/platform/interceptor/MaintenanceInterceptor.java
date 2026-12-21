package com.campus.platform.interceptor;

import com.campus.platform.common.MaintenanceException;
import com.campus.platform.config.SystemConfigHolder;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 维护模式拦截器：当系统配置 maintenance_mode=true 时，
 * 学生端所有 API 返回 503 维护提示（管理端 /api/admin/** 不受影响，管理员可随时关闭维护）。
 *
 * <p>抛出 {@link MaintenanceException}，由 {@code GlobalExceptionHandler} 统一写出 503 响应。
 */
@Component
@RequiredArgsConstructor
public class MaintenanceInterceptor implements HandlerInterceptor {

    private final SystemConfigHolder systemConfigHolder;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (systemConfigHolder.isMaintenanceMode()) {
            throw new MaintenanceException();
        }
        return true;
    }
}