package com.campus.platform.module.post.converter;

import com.campus.platform.module.post.entity.Post;
import com.campus.platform.module.post.entity.PostComment;
import com.campus.platform.module.post.vo.CommentVO;
import com.campus.platform.module.post.vo.PostVO;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * 动态模块对象转换（MapStruct 编译期生成实现，替代 BeanUtil 运行时反射拷贝）。
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface PostConverter {

    PostConverter INSTANCE = Mappers.getMapper(PostConverter.class);

    /** 动态实体 → 动态 VO（imageList / 作者昵称头像 / 点赞收藏状态由业务层填充） */
    PostVO toPostVO(Post post);

    /** 评论实体 → 评论 VO（评论者昵称头像由业务层填充） */
    CommentVO toCommentVO(PostComment comment);
}