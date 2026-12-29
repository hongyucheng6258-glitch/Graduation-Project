package com.campus.platform.module.post.controller;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.campus.platform.module.post.dto.PostPublishDTO;
import com.campus.platform.module.post.entity.PostComment;
import com.campus.platform.module.post.service.IPostService;
import com.campus.platform.module.post.dto.CommentDTO;
import com.campus.platform.module.post.vo.CommentVO;
import com.campus.platform.module.post.vo.PostVO;
import com.campus.platform.module.post.entity.Post;

import com.campus.platform.common.BizException;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.Result;
import com.campus.platform.common.ResultCode;
import com.campus.platform.common.UserContext;
import com.campus.platform.config.SystemConfigHolder;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@org.springframework.validation.annotation.Validated
@RequestMapping("/api/post")
@RequiredArgsConstructor
public class PostController {
    private final IPostService postService;
    private final SystemConfigHolder systemConfigHolder;

    @PostMapping
    public Result<Post> publish(@Valid @RequestBody PostPublishDTO dto) {
        if (!systemConfigHolder.isPostPublishEnabled()) {
            throw new BizException(ResultCode.FORBIDDEN, "当前已关闭动态发布，请联系管理员");
        }
        return Result.ok(postService.publish(UserContext.getUid(), dto));
    }

    @GetMapping("/friends")
    public Result<PageResult<PostVO>> friends(@Min(1) @RequestParam(defaultValue="1") int pageNum,
                                              @Min(1) @Max(50) @RequestParam(defaultValue="8") int pageSize) {
        return Result.ok(postService.friends(UserContext.getUid(), pageNum, pageSize));
    }

    @GetMapping("/list")
    public Result<PageResult<PostVO>> list(
            @RequestParam(required = false) String keyword,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "10") Integer pageSize,
            @RequestParam(defaultValue = "true") boolean compactImages) {
        UserContext.CurrentUser current = UserContext.get();
        Long uid = current == null ? null : current.uid();
        return Result.ok(postService.list(uid, keyword, pageNum, pageSize, compactImages));
    }

    @GetMapping("/{id}/images/{index}")
    public ResponseEntity<byte[]> image(@PathVariable Long id, @PathVariable int index) {
        var image = postService.image(id, index);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(image.contentType()))
                .header("X-Content-Type-Options", "nosniff").body(image.bytes());
    }

    /** 动态详情（分享直达；仅返回审核通过的可见动态） */
    @GetMapping("/{id}")
    public Result<PostVO> detail(@PathVariable Long id) {
        UserContext.CurrentUser current = UserContext.get();
        Long uid = current == null ? null : current.uid();
        return Result.ok(postService.detail(uid, id));
    }

    @PostMapping("/{id}/like")
    public Result<Void> like(@PathVariable Long id) {
        postService.like(UserContext.getUid(), id);
        return Result.ok();
    }

    @DeleteMapping("/{id}/like")
    public Result<Void> unlike(@PathVariable Long id) {
        postService.unlike(UserContext.getUid(), id);
        return Result.ok();
    }

    @PostMapping("/{id}/comment")
    public Result<PostComment> comment(@PathVariable Long id, @Valid @RequestBody CommentDTO dto) {
        return Result.ok(postService.comment(UserContext.getUid(), id, dto));
    }

    @GetMapping("/{id}/comments")
    public Result<PageResult<CommentVO>> comments(
            @PathVariable Long id,
            @Min(value = 1, message = "页码不能小于1") @RequestParam(defaultValue = "1") Integer pageNum,
            @Min(value = 1, message = "每页条数不能小于1") @Max(value = 100, message = "每页条数不能超过100") @RequestParam(defaultValue = "20") Integer pageSize) {
        return Result.ok(postService.comments(id, pageNum, pageSize));
    }
}
