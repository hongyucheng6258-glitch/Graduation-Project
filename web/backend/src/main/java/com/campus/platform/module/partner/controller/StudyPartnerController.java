package com.campus.platform.module.partner.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.partner.dto.StudyPartnerDTO;
import com.campus.platform.module.partner.entity.StudyPartner;
import com.campus.platform.module.partner.service.IStudyPartnerService;
import com.campus.platform.module.partner.vo.StudyPartnerVO;
import jakarta.validation.Valid;
import jakarta.annotation.Resource;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 学习搭子 */
@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/partner")
public class StudyPartnerController {

    @Resource
    private IStudyPartnerService partnerService;

    /** 发布搭子信息 */
    @PostMapping
    public Result<StudyPartner> publish(@Valid @RequestBody StudyPartnerDTO dto) {
        return Result.ok(partnerService.publish(UserContext.getUid(), dto));
    }

    /** 公开列表 */
    @GetMapping("/list")
    public Result<PageResult<StudyPartnerVO>> list(
            @RequestParam(required = false) String subject,
            @RequestParam(required = false) String keyword,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize) {
        return Result.ok(partnerService.list(subject, keyword, pageNum, pageSize));
    }

    /** 我的发布 */
    @GetMapping("/my")
    public Result<PageResult<StudyPartnerVO>> my(
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize) {
        return Result.ok(partnerService.myList(UserContext.getUid(), pageNum, pageSize));
    }

    /** AI 智能匹配 */
    @PostMapping("/match")
    public Result<List<StudyPartnerVO>> match(@Valid @RequestBody StudyPartnerDTO dto) {
        return Result.ok(partnerService.match(UserContext.getUid(), dto));
    }

    /** 标记已找到 */
    @PutMapping("/{id}/finish")
    public Result<Void> finish(@PathVariable Long id) {
        partnerService.finish(UserContext.getUid(), id);
        return Result.ok();
    }
}
