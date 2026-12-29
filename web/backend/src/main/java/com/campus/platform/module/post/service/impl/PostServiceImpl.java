package com.campus.platform.module.post.service.impl;

import com.campus.platform.module.upload.service.PublicationImages;
import com.campus.platform.module.post.service.IPostService;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import com.campus.platform.module.post.mapper.PostCommentMapper;
import com.campus.platform.module.post.mapper.PostLikeMapper;
import com.campus.platform.module.post.dto.PostPublishDTO;
import com.campus.platform.module.post.entity.PostComment;
import com.campus.platform.module.post.dto.CommentDTO;
import com.campus.platform.module.post.mapper.PostMapper;
import com.campus.platform.module.post.vo.CommentVO;
import com.campus.platform.module.post.entity.PostLike;
import com.campus.platform.module.post.vo.PostVO;
import com.campus.platform.module.post.entity.Post;

import com.campus.platform.module.ai.service.IContentAiAuditService;
import com.campus.platform.module.favorite.entity.Favorite;
import com.campus.platform.module.favorite.mapper.FavoriteMapper;
import com.campus.platform.module.message.service.IMessageService;
import com.campus.platform.utils.ImageListJson;
import com.campus.platform.utils.ConcurrentPageCount;

import com.campus.platform.module.post.converter.PostConverter;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.module.ai.gateway.SensitiveWordService;
import com.campus.platform.common.BizException;
import com.campus.platform.utils.ListedImages;
import com.campus.platform.common.Constants;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Base64;
import java.util.Locale;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * 动态广场服务（C6）：发布（待审）→ 点赞（防重）→ 评论（DFA机审）。
 */
@Service
public class PostServiceImpl extends ServiceImpl<PostMapper, Post> implements IPostService {
    private static final Pattern INLINE_IMAGE = Pattern.compile("^data:(image/(?:jpeg|jpg|png|gif|webp));base64,", Pattern.CASE_INSENSITIVE);

    @Resource
    private PublicationImages pictures;
    private final ConcurrentPageCount publicCount = new ConcurrentPageCount();
    @Resource
    private PostMapper postMapper;
    @Resource
    private PostCommentMapper commentMapper;
    @Resource
    private PostLikeMapper likeMapper;
    @Resource
    private UserMapper userMapper;
    @Resource
    private SensitiveWordService sensitiveWordService;
    @Resource
    private IMessageService messageService;
    @Resource
    private FavoriteMapper favoriteMapper;
    @Resource
    private IContentAiAuditService contentAiAuditService;

    /** 发动态（先审后发） */
    @Override
    public Post publish(Long userId, PostPublishDTO dto) {
        if (sensitiveWordService.contains(dto.getContent())) {
            throw new BizException(ResultCode.SENSITIVE_WORD);
        }
        Post post = new Post();
        post.setUserId(userId);
        post.setContent(dto.getContent());
        post.setImages(ImageListJson.forPublication(dto.getImages(), 9));
        post.setLikeCount(0);
        post.setCommentCount(0);
        post.setAuditStatus(Constants.AUDIT_PENDING);
        pictures.persist(userId, Constants.BIZ_POST, dto.getImages(),
                () -> postMapper.insert(post), post::getId);
        contentAiAuditService.audit(Constants.BIZ_POST, post, userId, null, dto.getContent());
        return post;
    }

    /** 动态广场（公开，仅审核通过） */
    @Override
    public PageResult<PostVO> list(Long currentUid, String keyword, int pageNum, int pageSize) {
        return list(currentUid, keyword, pageNum, pageSize, false);
    }

    @Override
    public PageResult<PostVO> list(Long currentUid, String keyword, int pageNum, int pageSize, boolean compactImages) {
        return feed(currentUid, keyword, pageNum, pageSize, compactImages, false);
    }

    @Override
    public PageResult<PostVO> friends(Long uid, int pageNum, int pageSize) {
        return feed(uid, null, pageNum, pageSize, true, true);
    }

    private PageResult<PostVO> feed(Long currentUid, String keyword, int pageNum, int pageSize,
                                    boolean compactImages, boolean friendsOnly) {
        String normalizedKeyword = keyword == null ? null : keyword.trim();
        var query = new LambdaQueryWrapper<Post>()
                .eq(Post::getAuditStatus, Constants.AUDIT_PASS)
                .like(normalizedKeyword != null && !normalizedKeyword.isEmpty(), Post::getContent, normalizedKeyword);
        if (friendsOnly) {
            query.apply("""
                EXISTS (SELECT 1 FROM friendship f WHERE f.status='accepted'
                  AND ((f.user1_id={0} AND f.user2_id=post.user_id)
                    OR (f.user2_id={0} AND f.user1_id=post.user_id)))
                AND EXISTS (SELECT 1 FROM user u WHERE u.id=post.user_id AND u.status=0)
                AND NOT EXISTS (SELECT 1 FROM user_block b WHERE
                    (b.user_id={0} AND b.blocked_user_id=post.user_id)
                    OR (b.user_id=post.user_id AND b.blocked_user_id={0}))
                """, currentUid);
        }
        boolean unfiltered = !friendsOnly && (normalizedKeyword == null || normalizedKeyword.isEmpty());
        Page<Post> paging = publicCount.page(pageNum, pageSize, unfiltered, () -> postMapper.selectCount(query));
        Page<Post> page = postMapper.selectPage(paging, query.orderByDesc(Post::getId));
        List<Post> posts = page.getRecords();
        Map<Long, User> authors = Map.of();
        Map<Long, Boolean> likes = Map.of();
        Map<Long, Boolean> favorites = Map.of();
        if (!posts.isEmpty()) {
            List<Long> authorIds = posts.stream().map(Post::getUserId).distinct().toList();
            authors = userMapper.selectBatchIds(authorIds).stream()
                    .collect(Collectors.toMap(User::getId, Function.identity()));
        }
        if (currentUid != null && !posts.isEmpty()) {
            List<Long> postIds = posts.stream().map(Post::getId).toList();
            likes = likeMapper.selectList(new LambdaQueryWrapper<PostLike>()
                    .eq(PostLike::getUserId, currentUid)
                    .in(PostLike::getPostId, postIds))
                    .stream().collect(Collectors.toMap(PostLike::getPostId, like -> true));
            favorites = favoriteMapper.selectList(new LambdaQueryWrapper<Favorite>()
                    .eq(Favorite::getUserId, currentUid)
                    .eq(Favorite::getTargetType, Constants.BIZ_POST)
                    .in(Favorite::getTargetId, postIds))
                    .stream().collect(Collectors.toMap(Favorite::getTargetId, favorite -> true));
        }
        return toListPage(page, authors, likes, favorites, compactImages);
    }

    private PageResult<PostVO> toListPage(Page<Post> page, Map<Long, User> authors,
                                          Map<Long, Boolean> likes, Map<Long, Boolean> favorites,
                                          boolean compactImages) {
        return PageResult.of(page, post -> {
            PostVO postView = PostConverter.INSTANCE.toPostVO(post);
            List<String> images = ImageListJson.parseJson(post.getImages());
            if (compactImages) {
                images = listedImages(post.getId(), images);
                postView.setImages(ImageListJson.toJson(images));
            }
            postView.setImageList(images);

            User author = authors.get(post.getUserId());
            if (author == null) {
                postView.setNickname("");
                postView.setAvatar(null);
            } else {
                postView.setNickname(author.getNickname());
                String avatar = author.getAvatar();
                if (compactImages) {
                    avatar = ListedImages.avatar(author.getId(), avatar);
                }
                postView.setAvatar(avatar);
            }
            postView.setLiked(likes.getOrDefault(post.getId(), false));
            postView.setFavorited(favorites.getOrDefault(post.getId(), false));
            return postView;
        });
    }

    private List<String> listedImages(Long postId, List<String> images) {
        return IntStream.range(0, images.size()).mapToObj(index -> {
            String image = images.get(index);
            return image != null && INLINE_IMAGE.matcher(image).lookingAt()
                    ? "/api/post/" + postId + "/images/" + index : image;
        }).toList();
    }

    @Override
    public InlineImage image(Long postId, int index) {
        List<String> images = ImageListJson.parseJson(checkVisible(postId).getImages());
        if (index < 0 || index >= images.size() || images.get(index) == null) {
            throw new BizException(ResultCode.NOT_FOUND, "动态图片不存在");
        }
        String image = images.get(index);
        if (image.startsWith("/api/media/picture/")) image = pictures.resolvePublic(image);
        var match = INLINE_IMAGE.matcher(image);
        if (!match.lookingAt()) throw new BizException(ResultCode.NOT_FOUND, "动态图片不存在");
        try {
            return new InlineImage(Base64.getDecoder().decode(image.substring(match.end())),
                    match.group(1).toLowerCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new BizException(ResultCode.NOT_FOUND, "动态图片无法读取");
        }
    }

    /** 动态详情（仅审核通过、可见的动态；第10项修复：供分享直达 ?post=id 使用，找不到/删除/未过审统一 NOT_FOUND） */
    @Override
    public PostVO detail(Long currentUid, Long postId) {
        Post post = checkVisible(postId);
        PostVO vo = PostConverter.INSTANCE.toPostVO(post);
        vo.setImageList(ImageListJson.parseJson(post.getImages()));
        User u = userMapper.selectById(post.getUserId());
        vo.setNickname(u == null ? "" : u.getNickname());
        vo.setAvatar(u == null ? null : u.getAvatar());
        if (currentUid != null) {
            vo.setLiked(likeMapper.selectCount(new LambdaQueryWrapper<PostLike>()
                    .eq(PostLike::getUserId, currentUid)
                    .eq(PostLike::getPostId, postId)) > 0);
            vo.setFavorited(favoriteMapper.selectCount(new LambdaQueryWrapper<Favorite>()
                    .eq(Favorite::getUserId, currentUid)
                    .eq(Favorite::getTargetType, Constants.BIZ_POST)
                    .eq(Favorite::getTargetId, postId)) > 0);
        }
        return vo;
    }

    /** 点赞（联合唯一索引防重复；计数用原子自增，防并发丢失更新） */
    @Transactional
    @Override
    public void like(Long userId, Long postId) {
        Post post = checkVisible(postId);
        PostLike like = new PostLike();
        like.setPostId(postId);
        like.setUserId(userId);
        try {
            likeMapper.insert(like);
        } catch (org.springframework.dao.DuplicateKeyException e) {
            // 并发双击：唯一索引保证只落一条，重复插入即已点赞
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "你已点赞过该动态");
        }
        postMapper.incrLikeCount(postId, 1);
        // 通知作者：有人点赞了你的动态（自己点赞不通知）
        if (!post.getUserId().equals(userId)) {
            User from = userMapper.selectById(userId);
            messageService.send(post.getUserId(), Constants.MSG_INTERACT,
                    "你的动态收到了赞",
                    String.format("「%s」赞了你的动态。", from == null ? "有用户" : from.getNickname()),
                    Constants.BIZ_POST, postId);
        }
    }

    /** 取消点赞（删除成功才减计数，原子自减且不为负） */
    @Transactional
    @Override
    public void unlike(Long userId, Long postId) {
        checkVisible(postId);
        long deleted = likeMapper.delete(new LambdaQueryWrapper<PostLike>()
                .eq(PostLike::getPostId, postId).eq(PostLike::getUserId, userId));
        if (deleted > 0) {
            postMapper.incrLikeCount(postId, -1);
        }
    }

    /**
     * 评论（DFA 机审：命中敏感词直接落库为隐藏状态并提示）。
     */
    @Transactional
    @Override
    public PostComment comment(Long userId, Long postId, CommentDTO dto) {
        Post post = checkVisible(postId);
        PostComment comment = new PostComment();
        comment.setPostId(postId);
        comment.setUserId(userId);
        comment.setContent(dto.getContent());
        // DFA 机审（Q3：评论走敏感词机审 + 举报兜底）
        if (sensitiveWordService.contains(dto.getContent())) {
            comment.setStatus(Constants.COMMENT_HIDDEN);
            commentMapper.insert(comment);
            throw new BizException(ResultCode.SENSITIVE_WORD);
        }
        comment.setStatus(Constants.COMMENT_NORMAL);
        commentMapper.insert(comment);
        // 原子自增评论数，避免并发下计数丢失
        postMapper.incrCommentCount(postId, 1);
        // 被评论消息（P1 触发点）
        if (!post.getUserId().equals(userId)) {
            User from = userMapper.selectById(userId);
            messageService.send(post.getUserId(), Constants.MSG_INTERACT,
                    "你的动态有新评论",
                    String.format("「%s」评论了你的动态：%s",
                            from == null ? "有用户" : from.getNickname(),
                            dto.getContent().length() > 50 ? dto.getContent().substring(0, 50) + "..." : dto.getContent()),
                    Constants.BIZ_POST, postId);
        }
        return comment;
    }

    /** 评论列表（公开，仅正常状态） */
    @Override
    public PageResult<CommentVO> comments(Long postId, int pageNum, int pageSize) {
        Page<PostComment> page = commentMapper.selectPage(new Page<>(pageNum, pageSize),
                new LambdaQueryWrapper<PostComment>()
                        .eq(PostComment::getPostId, postId)
                        .eq(PostComment::getStatus, Constants.COMMENT_NORMAL)
                        .orderByAsc(PostComment::getId));
        List<PostComment> records = page.getRecords();
        Map<Long, User> userMap = records.isEmpty() ? Map.of() :
                userMapper.selectBatchIds(records.stream().map(PostComment::getUserId).distinct().toList())
                        .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        return PageResult.of(page, c -> {
            CommentVO vo = PostConverter.INSTANCE.toCommentVO(c);
            User u = userMap.get(c.getUserId());
            vo.setNickname(u == null ? "" : u.getNickname());
            vo.setAvatar(u == null ? null : u.getAvatar());
            return vo;
        });
    }

    private Post checkVisible(Long postId) {
        Post post = postMapper.selectById(postId);
        if (post == null || post.getAuditStatus() != Constants.AUDIT_PASS) {
            throw new BizException(ResultCode.NOT_FOUND, "动态不存在或未通过审核");
        }
        return post;
    }
}
