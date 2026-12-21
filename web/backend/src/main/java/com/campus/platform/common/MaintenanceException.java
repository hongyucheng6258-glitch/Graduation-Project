package com.campus.platform.common;

/**
 * 系统维护中：由维护模式拦截器抛出，全局异常处理器返回 HTTP 503。
 */
public class MaintenanceException extends RuntimeException {
    public MaintenanceException() {
        super("系统维护中，请稍后再试");
    }
}