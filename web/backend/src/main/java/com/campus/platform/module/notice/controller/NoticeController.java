package com.campus.platform.module.notice.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.module.notice.service.INoticeService;
import com.campus.platform.module.notice.entity.Notice;

import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.*;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/notice")
public class NoticeController {
    @Resource
    private INoticeService noticeService;

    @GetMapping("/list")
    public Result<PageResult<Notice>> list(@RequestParam(required=false) String keyword,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize) {
        return Result.ok(noticeService.search(keyword,pageNum,pageSize));
    }

    @GetMapping("/{id}")
    public Result<Notice> detail(@PathVariable Long id) {
        return Result.ok(noticeService.detail(id));
    }
}
