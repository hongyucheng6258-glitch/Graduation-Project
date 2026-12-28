package com.campus.platform.interceptor;

import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.ResultCode;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.admin.service.AdminPermissionService;
import com.campus.platform.module.auth.service.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsUtils;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 管理端登录拦截器：校验管理员 Sa-Token 会话，并核对管理员当前仍存在、可用。
 *
 * <p>管理员被删除、禁用或降权时，TokenService#kickoutAdmin 会清掉其全部会话，
 * 存量 token 在下一次请求即失效。
 */
@Component
@RequiredArgsConstructor
public class AdminInterceptor implements HandlerInterceptor {

    private final TokenService tokenService;
    private final AdminPermissionService adminPermissionService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // 浏览器预检不携带管理员凭据，来源和方法交由 Spring MVC 的 CORS 配置校验。
        if (CorsUtils.isPreFlightRequest(request)) {
            return true;
        }
        String token = resolveToken(request);
        Long adminId = tokenService.adminId(token);
        if (adminId == null) {
            throw new BizException(ResultCode.UNAUTHORIZED);
        }
        try {
            adminPermissionService.requireActive(adminId);
            UserContext.set(adminId, Constants.ROLE_ADMIN);
            return true;
        } catch (Exception e) {
            throw new BizException(ResultCode.UNAUTHORIZED);
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        UserContext.clear();
    }

    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        return (header != null && header.startsWith("Bearer ")) ? header.substring(7) : null;
    }
}