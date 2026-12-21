package com.campus.platform.interceptor;

import com.campus.platform.common.GlobalExceptionHandler;
import com.campus.platform.config.SystemConfigHolder;
import com.campus.platform.module.auth.service.TokenService;
import com.campus.platform.module.user.mapper.UserMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 验证拦截器抛出的异常经 DispatcherServlet 交给 @RestControllerAdvice 后，
 * 与原先手写响应体的 HTTP 状态码和业务码完全一致。
 */
@DisplayName("拦截器异常 -> 全局异常处理器 响应契约")
class InterceptorExceptionFlowTest {

    @RestController
    static class ProbeController {
        @GetMapping("/api/probe")
        public String probe() {
            return "ok";
        }
    }

    private MockMvc mvcWith(TokenService tokenService, UserMapper userMapper, SystemConfigHolder config) {
        LoginInterceptor login = new LoginInterceptor(tokenService, userMapper);
        MaintenanceInterceptor maintenance = new MaintenanceInterceptor(config);
        return MockMvcBuilders.standaloneSetup(new ProbeController())
                .addInterceptors(maintenance, login)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("未登录访问受保护接口：HTTP 200 + 业务码 401")
    void unauthenticatedReturnsBusiness401() throws Exception {
        TokenService tokenService = mock(TokenService.class);
        UserMapper userMapper = mock(UserMapper.class);
        SystemConfigHolder config = mock(SystemConfigHolder.class);
        when(tokenService.studentId(any())).thenReturn(null);
        when(config.isMaintenanceMode()).thenReturn(false);

        mvcWith(tokenService, userMapper, config).perform(get("/api/probe"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.code").value(401));
    }

    @Test
    @DisplayName("维护模式：HTTP 503 + 业务码 503")
    void maintenanceReturnsHttp503() throws Exception {
        TokenService tokenService = mock(TokenService.class);
        UserMapper userMapper = mock(UserMapper.class);
        SystemConfigHolder config = mock(SystemConfigHolder.class);
        when(config.isMaintenanceMode()).thenReturn(true);

        mvcWith(tokenService, userMapper, config).perform(get("/api/probe"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value(503));
    }
}