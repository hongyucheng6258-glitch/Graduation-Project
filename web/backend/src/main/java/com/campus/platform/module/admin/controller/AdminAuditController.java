package com.campus.platform.module.admin.controller;

import com.campus.platform.module.upload.service.PublicationImages;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.module.admin.audit.AdminOperation;
import com.campus.platform.module.admin.audit.AdminPermission;

import com.campus.platform.module.admin.service.IAuditService;
import com.campus.platform.module.admin.dto.AuditDTO;

import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.idle.entity.IdleItem;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/admin/audit")
@RequiredArgsConstructor
public class AdminAuditController {
    private final IAuditService auditService;
    private final PublicationImages pictures;

    @GetMapping("/picture/{id}")
    public Result<String> picture(@PathVariable long id) {
        return Result.ok(pictures.read(id, null, true));
    }

    @GetMapping("/pending")
    public Result<PageResult<?>> pendingList(
            @RequestParam(defaultValue = "idle") String type,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(defaultValue = "false") boolean riskOnly) {
        return Result.ok(auditService.pendingList(type, pageNum, pageSize, riskOnly));
    }

    @GetMapping("/idle/{id}")
    public Result<IdleItem> idleDetail(@PathVariable Long id) {
        return Result.ok(auditService.idleDetail(id));
    }

    @GetMapping("/activity/{id}")
    public Result<Activity> activityDetail(@PathVariable Long id) {
        return Result.ok(auditService.activityDetail(id));
    }

    @GetMapping("/all")
    public Result<PageResult<?>> all(
            @RequestParam String type,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long record,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") int pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") int pageSize) {
        return Result.ok(auditService.allList(type, keyword, record, pageNum, pageSize));
    }

    @PutMapping("/{type}/{id}/pass")
    @AdminOperation(permission = AdminPermission.CONTENT_REVIEW, module = "audit", action = "pass", idArgument = 1)
    public Result<Void> pass(@PathVariable String type, @PathVariable Long id,
                        @RequestParam(defaultValue = "false") boolean pendingOnly) {
        auditService.pass(type, id, pendingOnly);
        return Result.ok();
    }

    @PutMapping("/{type}/{id}/reject")
    @AdminOperation(permission = AdminPermission.CONTENT_REVIEW, module = "audit", action = "reject", idArgument = 1)
    public Result<Void> reject(@PathVariable String type, @PathVariable Long id, @Valid @RequestBody AuditDTO dto,
                          @RequestParam(defaultValue = "false") boolean pendingOnly) {
        auditService.reject(type, id, dto.getReason(), pendingOnly);
        return Result.ok();
    }
}
