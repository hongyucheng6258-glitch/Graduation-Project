package com.campus.platform.module.admin.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.module.admin.audit.AdminOperation;
import com.campus.platform.module.admin.audit.AdminPermission;
import com.campus.platform.module.admin.service.AdminPermissionService;

import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.report.dto.ReportHandleDTO;
import com.campus.platform.module.report.entity.Report;
import com.campus.platform.module.report.service.IReportAdminService;
import com.campus.platform.module.report.vo.ReportVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/admin/report")
@RequiredArgsConstructor
public class AdminReportController {
    private final IReportAdminService reportAdminService;
    private final AdminPermissionService adminPermissions;

    @GetMapping("/list")
    public Result<PageResult<ReportVO>> list(
            @RequestParam(required = false) Integer status,
            @RequestParam(required = false) Long record,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize) {
        return Result.ok(reportAdminService.list(status, record, pageNum, pageSize));
    }

    @GetMapping("/{id}")
    public Result<Report> detail(@PathVariable Long id) {
        return Result.ok(reportAdminService.detail(id));
    }

    @GetMapping("/{id}/chat-evidence")
    public Result<IReportAdminService.ChatEvidence> chatEvidence(@PathVariable Long id) {
        adminPermissions.require(AdminPermission.REPORT_HANDLE);
        return Result.ok(reportAdminService.chatEvidence(id));
    }

    @PutMapping("/{id}/handle")
    @AdminOperation(permission = AdminPermission.REPORT_HANDLE, module = "report", action = "handle", idArgument = 0)
    public Result<Void> handle(@PathVariable Long id, @Valid @RequestBody ReportHandleDTO dto) {
        reportAdminService.handle(UserContext.getUid(), id, dto);
        return Result.ok();
    }
}
