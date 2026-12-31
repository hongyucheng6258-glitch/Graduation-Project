package com.campus.platform.module.admin.service.impl;

import com.campus.platform.module.admin.service.IAuditService;
import jakarta.annotation.Resource;
import com.campus.platform.module.message.service.IMessageService;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.activity.mapper.ActivityMemberMapper;
import com.campus.platform.module.activity.service.ActivityWaitlist;
import com.campus.platform.module.activity.service.IActivityScheduleService;
import com.campus.platform.module.activity.service.impl.ActivityServiceImpl;
import java.time.LocalDateTime;
import com.campus.platform.module.idle.entity.IdleItem;
import com.campus.platform.module.idle.mapper.IdleItemMapper;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.lostfound.mapper.LostFoundMapper;
import com.campus.platform.module.partner.entity.StudyPartner;
import com.campus.platform.module.partner.mapper.StudyPartnerMapper;
import com.campus.platform.module.post.entity.Post;
import com.campus.platform.module.post.mapper.PostMapper;
import com.campus.platform.module.qa.entity.CampusQuestion;
import com.campus.platform.module.qa.mapper.CampusQuestionMapper;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import cn.hutool.core.util.StrUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * 通用审核服务（D2，架构设计 1.1 难点3）：
 * UGC（idle/activity/lostfound/post/partner）统一 audit_status 状态机；
 * 通过/驳回后消息通知作者。
 */
@Service
public class AuditServiceImpl implements IAuditService {

    @Resource
    private IdleItemMapper idleItemMapper;
    @Resource
    private ActivityMapper activityMapper;
    @Resource
    private ActivityMemberMapper activityMemberMapper;
    @Resource
    private ActivityWaitlist activityWaitlist;
    @Resource
    private LostFoundMapper lostFoundMapper;
    @Resource
    private PostMapper postMapper;
    @Resource
    private StudyPartnerMapper studyPartnerMapper;
    @Resource
    private CampusQuestionMapper questionMapper;
    @Resource
    private IMessageService messageService;
    @Resource
    private UserMapper userMapper;
    @Resource
    private ObjectMapper objectMapper;

    /** 待审列表 */
    @Override
    public PageResult<?> pendingList(String type, int pageNum, int pageSize) {
        return pendingList(type, pageNum, pageSize, false);
    }

    @Override
    public PageResult<?> pendingList(String type, int pageNum, int pageSize, boolean riskOnly) {
        return switch (type) {
            case Constants.BIZ_IDLE -> withAuthor(idleItemMapper.selectPage(
                    new Page<>(pageNum, pageSize),
                    new LambdaQueryWrapper<IdleItem>()
                            .eq(IdleItem::getAuditStatus, Constants.AUDIT_PENDING)
                            .ge(riskOnly, IdleItem::getAiRiskLevel, 1)
                            .orderByAsc(IdleItem::getId)), IdleItem::getUserId);
            case Constants.BIZ_ACTIVITY -> withAuthor(activityMapper.selectPage(
                    new Page<>(pageNum, pageSize),
                    new LambdaQueryWrapper<Activity>()
                            .eq(Activity::getAuditStatus, Constants.AUDIT_PENDING)
                            .ge(riskOnly, Activity::getAiRiskLevel, 1)
                            .orderByAsc(Activity::getId)), Activity::getUserId);
            case Constants.BIZ_LOSTFOUND -> withAuthor(lostFoundMapper.selectPage(
                    new Page<>(pageNum, pageSize),
                    new LambdaQueryWrapper<LostFound>()
                            .eq(LostFound::getAuditStatus, Constants.AUDIT_PENDING)
                            .ge(riskOnly, LostFound::getAiRiskLevel, 1)
                            .orderByAsc(LostFound::getId)), LostFound::getUserId);
            case Constants.BIZ_POST -> withAuthor(postMapper.selectPage(
                    new Page<>(pageNum, pageSize),
                    new LambdaQueryWrapper<Post>()
                            .eq(Post::getAuditStatus, Constants.AUDIT_PENDING)
                            .ge(riskOnly, Post::getAiRiskLevel, 1)
                            .orderByAsc(Post::getId)), Post::getUserId);
            case Constants.BIZ_PARTNER -> withAuthor(studyPartnerMapper.selectPage(
                    new Page<>(pageNum, pageSize),
                    new LambdaQueryWrapper<StudyPartner>()
                            .eq(StudyPartner::getAuditStatus, Constants.AUDIT_PENDING)
                            .ge(riskOnly, StudyPartner::getAiRiskLevel, 1)
                            .orderByAsc(StudyPartner::getId)), StudyPartner::getUserId);
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的审核类型: " + type);
        };
    }

    @Override
    public IdleItem idleDetail(Long id) {
        var item = idleItemMapper.selectById(id);
        if (item == null) throw new BizException(ResultCode.NOT_FOUND, "未找到闲置记录");
        return item;
    }

    @Override
    public Activity activityDetail(Long id) {
        var activity = activityMapper.selectById(id);
        if (activity == null) throw new BizException(ResultCode.NOT_FOUND, "未找到活动记录");
        return activity;
    }

    /** 全量内容列表：自动通过、人工通过、待审核、已驳回均可管理。 */
    @Override
    public PageResult<?> allList(String type, String keyword, Long record, int pageNum, int pageSize) {
        return switch (type) {
            case Constants.BIZ_IDLE -> searchList(idleItemMapper, pageNum, pageSize, keyword, record,
                    IdleItem::getId, IdleItem::getUserId, IdleItem::getTitle, IdleItem::getDescription);
            case Constants.BIZ_ACTIVITY -> searchList(activityMapper, pageNum, pageSize, keyword, record,
                    Activity::getId, Activity::getUserId, Activity::getTitle, Activity::getDescription);
            case Constants.BIZ_LOSTFOUND -> searchList(lostFoundMapper, pageNum, pageSize, keyword, record,
                    LostFound::getId, LostFound::getUserId, LostFound::getTitle, LostFound::getDescription);
            case Constants.BIZ_POST -> searchList(postMapper, pageNum, pageSize, keyword, record,
                    Post::getId, Post::getUserId, Post::getContent);
            case Constants.BIZ_PARTNER -> searchList(studyPartnerMapper, pageNum, pageSize, keyword, record,
                    StudyPartner::getId, StudyPartner::getUserId, StudyPartner::getSubject, StudyPartner::getGoal, StudyPartner::getIntro);
            case Constants.BIZ_QA -> searchList(questionMapper, pageNum, pageSize, keyword, record,
                    CampusQuestion::getId, CampusQuestion::getUserId, CampusQuestion::getTitle, CampusQuestion::getContent);
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的内容类型: " + type);
        };
    }

    /** 批量补作者昵称：把实体转为 Map 并追加 authorName，前端不再只显示作者 ID。 */
    private <T> PageResult<Map<String, Object>> withAuthor(Page<T> page, SFunction<T, Long> userIdGetter) {
        List<Long> ids = page.getRecords().stream().map(userIdGetter).filter(Objects::nonNull).distinct().toList();
        Map<Long, User> users = ids.isEmpty() ? Map.of() : userMapper.selectBatchIds(ids).stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        // 保留上下架所需的原始 status，展示口径与学生端统一。仅在本页含活动时查询占位。
        List<Long> activities = page.getRecords().stream().filter(Activity.class::isInstance)
                .map(Activity.class::cast).map(Activity::getId).toList();
        LocalDateTime now = LocalDateTime.now(IActivityScheduleService.CAMPUS_ZONE).withNano(0);
        Map<Long, ActivityMemberMapper.ActivityCapacity> capacity = activities.isEmpty()
                ? Map.of() : activityMemberMapper.capacityByActivities(activities);
        Map<Long, Long> holds = activities.isEmpty() ? Map.of() : activityWaitlist.activeOffersByActivity(activities, now);
        return PageResult.of(page, item -> {
            User author = users.get(userIdGetter.apply(item));
            Map<String, Object> row = objectMapper.convertValue(item, new TypeReference<Map<String, Object>>() {});
            if (item instanceof Activity activity) {
                var count = capacity.get(activity.getId());
                long occupied = (count == null ? 0 : count.approved() + count.pending())
                        + holds.getOrDefault(activity.getId(), 0L);
                var display = ActivityServiceImpl.resolveDisplayStatus(activity, now, occupied);
                row.put("displayStatusText", display.text);
                row.put("displayStatus", display.status);
                row.put("occupiedSeats", occupied);
            }
            row.put("authorName", author == null ? "—"
                    : StrUtil.blankToDefault(author.getNickname(), StrUtil.blankToDefault(author.getStudentNo(), "—")));
            row.put("authorNo", author == null ? "" : StrUtil.nullToEmpty(author.getStudentNo()));
            return row;
        });
    }

    @SafeVarargs
    private <T> PageResult<Map<String, Object>> searchList(BaseMapper<T> mapper, int pageNum, int pageSize,
                                       String keyword, Long record, SFunction<T, Long> id, SFunction<T, Long> userIdGetter,
                                       SFunction<T, String> firstField, SFunction<T, String>... otherFields) {
        LambdaQueryWrapper<T> query = new LambdaQueryWrapper<T>().eq(record != null, id, record);
        if (keyword != null && !keyword.isBlank()) {
            String text = keyword.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            query.and(fields -> {
                fields.like(firstField, text);
                for (SFunction<T, String> field : otherFields) {
                    fields.or().like(field, text);
                }
            });
        }
        return withAuthor(mapper.selectPage(new Page<>(pageNum, pageSize), query.orderByDesc(id)), userIdGetter);
    }

    /** 审核通过 → 通知作者 */
    @Transactional
    @Override
    public void pass(String type, Long id) {
        pass(type, id, false);
    }

    @Transactional
    @Override
    public void pass(String type, Long id, boolean pendingOnly) {
        if (Constants.BIZ_IDLE.equals(type)) {
            reviewIdle(id, Constants.AUDIT_PASS, null, pendingOnly);
            return;
        }
        if (Constants.BIZ_ACTIVITY.equals(type)) {
            reviewActivity(id, Constants.AUDIT_PASS, null, pendingOnly);
            return;
        }
        AuditedTarget target = doAudit(type, id, Constants.AUDIT_PASS, null, pendingOnly);
        if (target != null) {
            notifyAuthor(target, true, null);
        }
    }

    /** 审核驳回（必填理由）→ 通知作者 */
    @Transactional
    @Override
    public void reject(String type, Long id, String reason) {
        reject(type, id, reason, false);
    }

    @Transactional
    @Override
    public void reject(String type, Long id, String reason, boolean pendingOnly) {
        if (Constants.BIZ_IDLE.equals(type)) {
            reviewIdle(id, Constants.AUDIT_REJECT, reason, pendingOnly);
            return;
        }
        if (Constants.BIZ_ACTIVITY.equals(type)) {
            reviewActivity(id, Constants.AUDIT_REJECT, reason, pendingOnly);
            return;
        }
        AuditedTarget target = doAudit(type, id, Constants.AUDIT_REJECT, reason, pendingOnly);
        if (target != null) {
            notifyAuthor(target, false, reason);
        }
    }

    @Transactional
    @Override
    public int reviewPendingIdle(Long id, boolean pass, String reason) {
        int decision = pass ? Constants.AUDIT_PASS : Constants.AUDIT_REJECT;
        reviewIdle(id, decision, pass ? null : reason, true);
        return decision;
    }

    @Transactional
    @Override
    public int reviewPendingActivity(Long id, boolean pass, String reason) {
        int decision = pass ? Constants.AUDIT_PASS : Constants.AUDIT_REJECT;
        reviewActivity(id, decision, pass ? null : reason, true);
        return decision;
    }

    private void reviewActivity(Long id, int decision, String reason, boolean pendingOnly) {
        var activity = activityMapper.selectForUpdate(id);
        if (activity == null) throw new BizException(ResultCode.NOT_FOUND, "内容不存在");
        if (pendingOnly && !Objects.equals(activity.getAuditStatus(), Constants.AUDIT_PENDING)) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该活动已处理，请刷新");
        }
        if (Objects.equals(activity.getAuditStatus(), decision) && Objects.equals(activity.getAuditReason(), reason)) return;
        String source = activity.getAiRiskLevel() == null ? "manual" : "ai_manual";
        activityMapper.updateAuditDecision(id, decision, reason, source);
        notifyAuthor(new AuditedTarget(activity.getUserId(), "活动「" + activity.getTitle() + "」", Constants.BIZ_ACTIVITY, id),
                decision == Constants.AUDIT_PASS, reason);
    }

    private void reviewIdle(Long id, int decision, String reason, boolean pendingOnly) {
        var item = idleItemMapper.lockForAudit(id);
        if (item == null) throw new BizException(ResultCode.NOT_FOUND, "内容不存在");
        if (pendingOnly && !Objects.equals(item.getAuditStatus(), Constants.AUDIT_PENDING)) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该闲置已处理，请刷新");
        }
        if (Objects.equals(item.getAuditStatus(), decision) && Objects.equals(item.getAuditReason(), reason)) return;
        String source = item.getAiRiskLevel() == null ? "manual" : "ai_manual";
        idleItemMapper.updateAuditDecision(id, decision, reason, source);
        notifyAuthor(new AuditedTarget(item.getUserId(), "闲置「" + item.getTitle() + "」", Constants.BIZ_IDLE, id),
                decision == Constants.AUDIT_PASS, reason);
    }

    /** 各类型统一更新审核状态，返回作者与可回跳的业务目标 */
    /**
     * 三类内容统一先锁行再判定，保证并发审核串行化；同状态同理由视为重复操作，
     * 返回 null 由调用方跳过通知（与 activity/idle 的幂等语义保持一致）。
     */
    private AuditedTarget doAudit(String type, Long id, int auditStatus, String reason, boolean pendingOnly) {
        switch (type) {
            case Constants.BIZ_LOSTFOUND -> {
                LostFound lf = lostFoundMapper.selectByIdForUpdate(id);
                if (lf == null) {
                    throw new BizException(ResultCode.NOT_FOUND, "内容不存在");
                }
                requirePending(lf.getAuditStatus(), pendingOnly);
                if (Objects.equals(lf.getAuditStatus(), auditStatus) && Objects.equals(lf.getAuditReason(), reason)) {
                    return null;
                }
                lf.setAuditStatus(auditStatus);
                lf.setAuditReason(reason);
                lf.setAuditSource(lf.getAiRiskLevel() == null ? "manual" : "ai_manual");
                lostFoundMapper.updateById(lf);
                if (auditStatus==Constants.AUDIT_PASS) lostFoundMapper.enqueue(id);
                return new AuditedTarget(lf.getUserId(), "失物招领「" + lf.getTitle() + "」", Constants.BIZ_LOSTFOUND, lf.getId());
            }
            case Constants.BIZ_POST -> {
                Post post = postMapper.selectByIdForUpdate(id);
                if (post == null) {
                    throw new BizException(ResultCode.NOT_FOUND, "内容不存在");
                }
                requirePending(post.getAuditStatus(), pendingOnly);
                if (Objects.equals(post.getAuditStatus(), auditStatus) && Objects.equals(post.getAuditReason(), reason)) {
                    return null;
                }
                post.setAuditStatus(auditStatus);
                post.setAuditReason(reason);
                post.setAuditSource(post.getAiRiskLevel() == null ? "manual" : "ai_manual");
                postMapper.updateById(post);
                String preview = post.getContent().length() > 20
                        ? post.getContent().substring(0, 20) + "..." : post.getContent();
                return new AuditedTarget(post.getUserId(), "动态「" + preview + "」", Constants.BIZ_POST, post.getId());
            }
            case Constants.BIZ_PARTNER -> {
                StudyPartner p = studyPartnerMapper.selectByIdForUpdate(id);
                if (p == null) {
                    throw new BizException(ResultCode.NOT_FOUND, "内容不存在");
                }
                requirePending(p.getAuditStatus(), pendingOnly);
                if (Objects.equals(p.getAuditStatus(), auditStatus) && Objects.equals(p.getAuditReason(), reason)) {
                    return null;
                }
                p.setAuditStatus(auditStatus);
                p.setAuditReason(reason);
                p.setAuditSource(p.getAiRiskLevel() == null ? "manual" : "ai_manual");
                studyPartnerMapper.updateById(p);
                return new AuditedTarget(p.getUserId(), "学习搭子「" + p.getSubject() + "」", Constants.BIZ_PARTNER, p.getId());
            }
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的审核类型: " + type);
        }
    }

    private void requirePending(Integer status, boolean pendingOnly) {
        if (pendingOnly && !Objects.equals(status, Constants.AUDIT_PENDING)) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该内容已处理，请刷新");
        }
    }

    private void notifyAuthor(AuditedTarget target, boolean passed, String reason) {
        String passedResult = Constants.BIZ_IDLE.equals(target.bizType())
                ? "已通过审核。可在我的闲置查看展示状态。" : "已通过审核，现已公开展示。";
        messageService.send(target.authorId(), Constants.MSG_AUDIT,
                passed ? "审核通过" : "审核未通过",
                passed ? "你发布的" + target.title() + passedResult
                        : "你发布的" + target.title() + "未通过审核，原因：" + reason,
                target.bizType(), target.bizId());
    }

    private record AuditedTarget(Long authorId, String title, String bizType, Long bizId) {
    }
}
