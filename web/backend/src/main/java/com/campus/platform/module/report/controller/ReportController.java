package com.campus.platform.module.report.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.module.report.service.IReportService;
import com.campus.platform.module.report.dto.ReportDTO;
import com.campus.platform.module.report.entity.Report;
import com.campus.platform.common.PageResult;

import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import jakarta.validation.Valid;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.*;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/report")
public class ReportController {
    @Resource
    private IReportService reportService;

    @PostMapping
    public Result<Report> submit(@Valid @RequestBody ReportDTO dto) {
        return Result.ok(reportService.submit(UserContext.getUid(), dto));
    }

    @GetMapping("/my")
    public Result<PageResult<Report>> my(
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize) {
        return Result.ok(reportService.myList(UserContext.getUid(), pageNum, pageSize));
    }
}
