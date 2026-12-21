package com.campus.platform.module.post.converter;

import com.campus.platform.module.post.entity.Post;
import com.campus.platform.module.post.entity.PostComment;
import com.campus.platform.module.post.vo.CommentVO;
import com.campus.platform.module.post.vo.PostVO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("PostConverter 动态对象转换")
class PostConverterTest {

    private final PostConverter converter = PostConverter.INSTANCE;

    @Test
    @DisplayName("动态实体应映射到动态 VO，扩展字段为空待业务层填充")
    void toPostVO_shouldCopyInheritedFields() {
        LocalDateTime create = LocalDateTime.of(2026, 3, 5, 20, 15);
        Post post = new Post();
        post.setId(10L);
        post.setUserId(20L);
        post.setContent("今天图书馆人好多");
        post.setImages("[\"/p1.png\"]");
        post.setLikeCount(12);
        post.setCommentCount(3);
        post.setAuditStatus(1);
        post.setAuditReason(null);
        post.setAiRiskLevel(0);
        post.setAiAuditReason("正常");
        post.setAuditSource("ai");
        post.setCreateTime(create);

        PostVO vo = converter.toPostVO(post);

        assertThat(vo.getId()).isEqualTo(10L);
        assertThat(vo.getUserId()).isEqualTo(20L);
        assertThat(vo.getContent()).isEqualTo("今天图书馆人好多");
        assertThat(vo.getImages()).isEqualTo("[\"/p1.png\"]");
        assertThat(vo.getLikeCount()).isEqualTo(12);
        assertThat(vo.getCommentCount()).isEqualTo(3);
        assertThat(vo.getAuditStatus()).isEqualTo(1);
        assertThat(vo.getAiRiskLevel()).isZero();
        assertThat(vo.getAiAuditReason()).isEqualTo("正常");
        assertThat(vo.getAuditSource()).isEqualTo("ai");
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getImageList()).isNull();
        assertThat(vo.getNickname()).isNull();
        assertThat(vo.getLiked()).isNull();
        assertThat(vo.getFavorited()).isNull();
    }

    @Test
    @DisplayName("评论实体应映射到评论 VO，评论者信息待业务层填充")
    void toCommentVO_shouldCopyCommentFields() {
        LocalDateTime create = LocalDateTime.of(2026, 3, 5, 21, 0);
        PostComment comment = new PostComment();
        comment.setId(31L);
        comment.setPostId(10L);
        comment.setUserId(22L);
        comment.setContent("确实，我排了半小时");
        comment.setStatus(0);
        comment.setCreateTime(create);

        CommentVO vo = converter.toCommentVO(comment);

        assertThat(vo.getId()).isEqualTo(31L);
        assertThat(vo.getPostId()).isEqualTo(10L);
        assertThat(vo.getUserId()).isEqualTo(22L);
        assertThat(vo.getContent()).isEqualTo("确实，我排了半小时");
        assertThat(vo.getStatus()).isZero();
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getNickname()).isNull();
        assertThat(vo.getAvatar()).isNull();
    }
}