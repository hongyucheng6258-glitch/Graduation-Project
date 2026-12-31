package com.campus.platform.common;

import lombok.Getter;

/**
 * 业务结果码枚举。
 */
@Getter
public enum ResultCode {

    SUCCESS(200, "success"),
    BAD_REQUEST(400, "参数错误"),
    UNAUTHORIZED(401, "未登录或登录已过期"),
    FORBIDDEN(403, "无权限"),
    NOT_FOUND(404, "资源不存在"),
    RATE_LIMITED(429, "操作过于频繁"),
    SYSTEM_ERROR(500, "系统错误"),
    SENSITIVE_WORD(1003, "内容包含敏感词"),
    AI_INVOKE_FAIL(1006, "AI调用失败"),
    AI_NOT_CONFIGURED(1010, "AI服务暂未配置"),
    AI_INFO_INSUFFICIENT(1011, "题目信息不足"),
    AUDIT_PENDING(1007, "内容正在审核中"),
    PDF_SCANNED(1008, "未能提取 PDF 文字，请使用可选中文字的文件，图片版可先做文字识别后再上传"),
    DUPLICATE_OPERATION(1009, "重复操作");

    private final Integer code;
    private final String message;

    ResultCode(Integer code, String message) {
        this.code = code;
        this.message = message;
    }
}
