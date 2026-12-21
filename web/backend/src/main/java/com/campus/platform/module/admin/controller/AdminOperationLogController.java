package com.campus.platform.module.admin.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import com.campus.platform.module.admin.audit.AdminPermission;
import com.campus.platform.module.admin.entity.AdminOperationLog;
import com.campus.platform.module.admin.service.IAdminOperationLogService;
import com.campus.platform.module.admin.service.AdminPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/admin/system/operation-log")
@RequiredArgsConstructor
public class AdminOperationLogController {
    private final AdminPermissionService permissions;
    private final IAdminOperationLogService logs;

    @GetMapping
    public Result<PageResult<AdminOperationLog>> list(
            @RequestParam(required = false) String username,
            @RequestParam(required = false) String module,
            @RequestParam(required = false) Long targetId,
            @RequestParam(required = false) Boolean succeeded,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") int pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") int pageSize) {
        permissions.require(AdminPermission.OPERATION_LOG_READ);
        return Result.ok(logs.list(username, module, targetId, succeeded, from, to, pageNum, pageSize));
    }
}
