package com.campus.platform.module.ai.faq;

import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.admin.audit.AdminOperation;
import com.campus.platform.module.admin.audit.AdminPermission;
import com.campus.platform.module.admin.service.AdminPermissionService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 管理端 FAQ 维护。写操作沿用 AI 配置权限并写入管理操作日志。
 */
@RestController
@RequestMapping("/api/admin/ai/agent/faqs")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "campus.faq.enabled", havingValue = "true")
public class AdminFaqController {
    private final IFaqService faqs;
    private final AdminPermissionService permissions;

    @GetMapping
    public Result<IFaqService.Page> list(@RequestParam(defaultValue = "") String keyword,
                                         @RequestParam(defaultValue = "") String state,
                                         @RequestParam(defaultValue = "1") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        permissions.requireActive(UserContext.getUid());
        return Result.ok(faqs.list(keyword, state, page, size));
    }

    @PostMapping
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "create")
    public Result<Long> create(@RequestBody IFaqService.Input input) {
        return Result.ok(faqs.create(UserContext.getUid(), input));
    }

    @PutMapping("/{id}")
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "update", idArgument = 0)
    public Result<Void> update(@PathVariable long id, @RequestBody IFaqService.Input input) {
        faqs.update(id, input);
        return Result.ok();
    }

    @DeleteMapping("/{id}")
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "delete", idArgument = 0)
    public Result<Void> remove(@PathVariable long id) {
        faqs.remove(id);
        return Result.ok();
    }

    @PatchMapping("/{id}/status")
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "status", idArgument = 0)
    public Result<Void> status(@PathVariable long id, @RequestBody Map<String, Boolean> body) {
        faqs.setEnabled(id, Boolean.TRUE.equals(body.get("enabled")));
        return Result.ok();
    }

    @PostMapping("/{id}/reindex")
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "reindex", idArgument = 0)
    public Result<Void> reindex(@PathVariable long id) {
        faqs.reindex(id);
        return Result.ok();
    }

    @PostMapping("/reindex-all")
    @AdminOperation(permission = AdminPermission.AI_CONFIG_EDIT, module = "faq", action = "reindex-all")
    public Result<Integer> reindexAll() {
        return Result.ok(faqs.reindexAll());
    }
}
