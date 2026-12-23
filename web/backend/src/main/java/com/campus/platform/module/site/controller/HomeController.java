package com.campus.platform.module.site.controller;

import com.campus.platform.module.site.vo.HomeAggregateVO;

import com.campus.platform.common.Result;
import com.campus.platform.module.notice.service.INoticeService;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/home")
public class HomeController {
    @Resource
    private INoticeService noticeService;

    @GetMapping("/aggregate")
    public Result<HomeAggregateVO> aggregate(@RequestParam(defaultValue = "false") boolean compact) {
        return Result.ok(compact ? noticeService.homeCards() : noticeService.homeAggregate());
    }
}
