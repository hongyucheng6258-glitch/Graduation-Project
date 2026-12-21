package com.campus.platform.common;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.HttpRequestMethodNotSupportedException;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("全局异常处理器：拦截器异常与参数校验异常")
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    @DisplayName("维护模式异常返回业务码 503")
    void maintenanceReturns503() {
        Result<Void> result = handler.handleMaintenance(new MaintenanceException());

        assertThat(result.getSuccess()).isFalse();
        assertThat(result.getCode()).isEqualTo(503);
        assertThat(result.getMessage()).isEqualTo("系统维护中，请稍后再试");
    }

    @Test
    @DisplayName("@Validated 参数校验失败取第一条校验消息并返回 400")
    void constraintViolationReturnsFirstMessage() {
        ConstraintViolation<?> violation = mock(ConstraintViolation.class);
        when(violation.getMessage()).thenReturn("页码不能小于1");
        ConstraintViolationException error = new ConstraintViolationException(Set.of(violation));

        Result<Void> result = handler.handleConstraintViolation(error);

        assertThat(result.getCode()).isEqualTo(400);
        assertThat(result.getMessage()).isEqualTo("页码不能小于1");
    }

    @Test
    @DisplayName("不支持的请求方法返回 400 而不是兜底 500")
    void methodNotSupportedReturns400() {
        Result<Void> result = handler.handleMethodNotSupported(
                new HttpRequestMethodNotSupportedException("PATCH"));

        assertThat(result.getCode()).isEqualTo(400);
        assertThat(result.getMessage()).isEqualTo("不支持的请求方法");
    }
}