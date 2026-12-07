package com.campus.platform.module.report.service.impl;

import com.campus.platform.module.report.dto.ReportHandleDTO;
import com.campus.platform.module.report.mapper.ReportMapper;
import com.campus.platform.module.report.service.IReportAdminService;
import com.campus.platform.module.report.entity.Report;
import com.campus.platform.module.report.vo.ReportVO;

import com.campus.platform.module.message.service.IMessageService;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.chat.mapper.ChatMessageMapper;
import com.campus.platform.module.admin.service.IAdminUserService;
import com.campus.platform.module.admin.service.IAdminContentService;
import com.campus.platform.module.idle.entity.IdleItem;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.post.entity.Post;
import com.campus.platform.module.post.entity.PostComment;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.idle.mapper.IdleItemMapper;
import com.campus.platform.module.lostfound.mapper.LostFoundMapper;
import com.campus.platform.module.post.mapper.PostCommentMapper;
import com.campus.platform.module.partner.mapper.StudyPartnerMapper;
import com.campus.platform.module.qa.mapper.CampusQuestionMapper;
import com.campus.platform.module.post.mapper.PostMapper;
import com.campus.platform.module.user.mapper.UserMapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cn.hutool.core.util.StrUtil;
import java.time.LocalDateTime;

/**
 * 管理端-举报处置闭环（D3）：处置（下架/警告/封禁）→ 通知举报人。
 */
@Service
public class ReportAdminServiceImpl extends ServiceImpl<ReportMapper, Report>
        implements IReportAdminService {

    @Resource
    private IdleItemMapper idleItemMapper;

    @Resource
    private ActivityMapper activityMapper;

    @Resource
    private LostFoundMapper lostFoundMapper;

    @Resource
    private PostMapper postMapper;

    @Resource
    private PostCommentMapper postCommentMapper;

    @Resource
    private StudyPartnerMapper studyPartnerMapper;

    @Resource
    private CampusQuestionMapper questionMapper;

    @Resource
    private UserMapper userMapper;

    @Resource
    private ChatMessageMapper chatMessageMapper;

    @Resource
    private IAdminUserService adminUserService;

    @Resource
    private IAdminContentService adminContentService;

    @Resource
    private IMessageService messageService;

    /** 举报列表（状态筛选） */
    @Override
    public PageResult<ReportVO> list(Integer status, Long record, int pageNum, int pageSize) {
        Page<Report> page = baseMapper.selectPage(new Page<>(pageNum, pageSize),
                new LambdaQueryWrapper<Report>()
                        .eq(status != null, Report::getStatus, status)
                        .eq(record != null, Report::getId, record)
                        .orderByDesc(Report::getId));
        return PageResult.of(page, this::toVO);
    }

    /** 补举报人昵称与被举报对象摘要，便于运营直接看懂工单 */
    private ReportVO toVO(Report report) {
        ReportVO vo = new ReportVO();
        vo.setId(report.getId());
        vo.setReporterId(report.getReporterId());
        vo.setTargetType(report.getTargetType());
        vo.setTargetId(report.getTargetId());
        vo.setReasonType(report.getReasonType());
        vo.setReason(report.getReason());
        vo.setStatus(report.getStatus());
        vo.setHandleResult(report.getHandleResult());
        vo.setHandlerId(report.getHandlerId());
        vo.setHandleTime(report.getHandleTime());
        vo.setCreateTime(report.getCreateTime());
        User reporter = report.getReporterId() == null ? null : userMapper.selectById(report.getReporterId());
        vo.setReporterName(reporter == null ? null
                : StrUtil.blankToDefault(reporter.getNickname(), reporter.getStudentNo()));
        vo.setTargetTitle(targetTitle(report.getTargetType(), report.getTargetId()));
        return vo;
    }

    /** 被举报对象摘要：标题优先，其次正文前 40 字 */
    private String targetTitle(String type, Long targetId) {
        if (type == null || targetId == null) return null;
        return switch (type) {
            case Constants.BIZ_IDLE -> {
                IdleItem item = idleItemMapper.selectById(targetId);
                yield item == null ? null : StrUtil.blankToDefault(item.getTitle(), StrUtil.brief(item.getDescription(), 40));
            }
            case Constants.BIZ_ACTIVITY -> {
                Activity activity = activityMapper.selectById(targetId);
                yield activity == null ? null : StrUtil.blankToDefault(activity.getTitle(), StrUtil.brief(activity.getDescription(), 40));
            }
            case Constants.BIZ_LOSTFOUND -> {
                LostFound lf = lostFoundMapper.selectById(targetId);
                yield lf == null ? null : StrUtil.blankToDefault(lf.getTitle(), StrUtil.brief(lf.getDescription(), 40));
            }
            case Constants.BIZ_POST -> {
                Post post = postMapper.selectById(targetId);
                yield post == null ? null : StrUtil.brief(post.getContent(), 40);
            }
            case "comment" -> {
                PostComment comment = postCommentMapper.selectById(targetId);
                yield comment == null ? null : StrUtil.brief(comment.getContent(), 40);
            }
            case Constants.BIZ_PARTNER -> {
                var partner = studyPartnerMapper.selectById(targetId);
                yield partner == null ? null : StrUtil.blankToDefault(partner.getSubject(), StrUtil.brief(partner.getIntro(), 40));
            }
            case Constants.BIZ_QA -> {
                var question = questionMapper.selectById(targetId);
                yield question == null ? null : StrUtil.blankToDefault(question.getTitle(), StrUtil.brief(question.getContent(), 40));
            }
            case Constants.BIZ_USER -> {
                User user = userMapper.selectById(targetId);
                yield user == null ? null : "用户 " + StrUtil.blankToDefault(user.getNickname(), user.getStudentNo());
            }
            default -> null;
        };
    }

    @Override
    public Report detail(Long id) {
        Report report = baseMapper.selectById(id);
        if (report == null) throw new BizException(ResultCode.NOT_FOUND, "举报不存在");
        return report;
    }

    @Override
    public ChatEvidence chatEvidence(Long id) {
        Report report = detail(id);
        if (!"chat_message".equals(report.getTargetType())) {
            throw new BizException(ResultCode.BAD_REQUEST, "此举报没有聊天消息");
        }
        var message = chatMessageMapper.selectById(report.getTargetId());
        if (message == null) throw new BizException(ResultCode.NOT_FOUND, "消息不存在");
        return new ChatEvidence(message.getSenderId(), message.getMessageType(), message.getContent());
    }

    /**
     * 处置举报。
     * action: offline=下架内容 / warn=警告发布者 / ban=封禁发布者 / ignore=举报不成立
     */
    @Transactional
    @Override
    public void handle(Long adminId, Long reportId, ReportHandleDTO dto) {
        Report report = baseMapper.lockById(reportId);
        if (report == null) throw new BizException(ResultCode.NOT_FOUND, "举报不存在");
        if (report.getStatus() == Constants.REPORT_HANDLED) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该举报已处理");
        }
        boolean isUserReport = Constants.BIZ_USER.equals(report.getTargetType());
        switch (dto.getAction()) {
            case "offline" -> {
                if (isUserReport) {
                    throw new BizException(ResultCode.BAD_REQUEST, "用户举报不支持下架操作");
                }
                offlineTarget(report.getTargetType(), report.getTargetId());
            }
            case "warn" -> warnTarget(report.getTargetType(), report.getTargetId(), dto.getHandleResult());
            case "ban" -> banAuthor(report.getTargetType(), report.getTargetId());
            case "ignore" -> { /* 举报不成立，仅关闭 */ }
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的处置动作");
        }
        report.setStatus(Constants.REPORT_HANDLED);
        report.setHandleResult(dto.getHandleResult());
        report.setHandlerId(adminId);
        report.setHandleTime(LocalDateTime.now());
        baseMapper.updateById(report);
        notifyReporter(report, reportId, isUserReport, dto.getHandleResult());
    }

    private void notifyReporter(Report report, Long reportId, boolean isUserReport, String handleResult) {
        String prefix = isUserReport ? "你举报的用户已处理完毕：" : "你举报的内容已处理完毕：";
        messageService.send(report.getReporterId(), Constants.MSG_AUDIT,
                "举报处理结果", prefix + handleResult, "report", reportId);
    }

    /** 按类型下架目标内容 */
    private void offlineTarget(String type, Long targetId) {
        switch (type) {
            case Constants.BIZ_IDLE, Constants.BIZ_ACTIVITY, Constants.BIZ_LOSTFOUND ->
                    adminContentService.offline(type, targetId);
            case Constants.BIZ_POST -> {
                Post post = postMapper.selectById(targetId);
                if (post != null) {
                    post.setAuditStatus(Constants.AUDIT_REJECT);
                    post.setAuditReason("举报处置下架");
                    postMapper.updateById(post);
                }
            }
            case "comment" -> {
                PostComment comment = postCommentMapper.selectById(targetId);
                if (comment != null) {
                    comment.setStatus(Constants.COMMENT_HIDDEN);
                    postCommentMapper.updateById(comment);
                }
            }
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的举报类型");
        }
    }

    private void warnTarget(String type, Long targetId, String handleResult) {
        Long authorId = requireAuthor(type, targetId);
        messageService.send(authorId, Constants.MSG_SYSTEM, "账号警告通知",
                "你因违反校园平台规范被举报并核实，本次予以警告：" + handleResult,
                null, null);
    }

    private void banAuthor(String type, Long targetId) {
        Long authorId = requireAuthor(type, targetId);
        adminUserService.updateStatus(authorId, Constants.USER_STATUS_BANNED);
        messageService.send(authorId, Constants.MSG_SYSTEM, "账号处罚通知",
                "因违规行为被举报核实，你的账号已被封禁，如有异议请联系管理员。",
                null, null);
    }

    private Long requireAuthor(String type, Long targetId) {
        Long authorId = switch (type) {
            case Constants.BIZ_IDLE -> {
                IdleItem item = idleItemMapper.selectById(targetId);
                yield item == null ? null : item.getUserId();
            }
            case Constants.BIZ_ACTIVITY -> {
                Activity activity = activityMapper.selectById(targetId);
                yield activity == null ? null : activity.getUserId();
            }
            case Constants.BIZ_LOSTFOUND -> {
                LostFound lf = lostFoundMapper.selectById(targetId);
                yield lf == null ? null : lf.getUserId();
            }
            case Constants.BIZ_POST -> {
                Post post = postMapper.selectById(targetId);
                yield post == null ? null : post.getUserId();
            }
            case "comment" -> {
                PostComment comment = postCommentMapper.selectById(targetId);
                yield comment == null ? null : comment.getUserId();
            }
            case "chat_message" -> {
                var message = chatMessageMapper.selectById(targetId);
                yield message == null ? null : message.getSenderId();
            }
            case Constants.BIZ_USER -> targetId;
            default -> null;
        };
        if (authorId == null || userMapper.selectById(authorId) == null) {
            throw new BizException(ResultCode.NOT_FOUND, "举报对象或发布者不存在");
        }
        return authorId;
    }
}
