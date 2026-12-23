package com.campus.platform.module.idle.service.impl;

import com.campus.platform.module.upload.service.PublicationImages;
import com.campus.platform.module.idle.service.IIdleService;
import com.campus.platform.module.idle.service.IIdleHandoffService;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import jakarta.annotation.Resource;
import com.campus.platform.module.idle.mapper.IdleAppointmentMapper;
import com.campus.platform.module.idle.vo.PendingAppointmentVO;
import com.campus.platform.module.idle.mapper.IdleReviewMapper;
import com.campus.platform.module.idle.entity.IdleAppointment;
import com.campus.platform.module.idle.mapper.IdleItemMapper;
import com.campus.platform.module.idle.dto.IdlePublishDTO;
import com.campus.platform.module.idle.vo.AppointmentVO;
import com.campus.platform.module.idle.vo.IdleDetailVO;
import com.campus.platform.module.idle.dto.AppointDTO;
import com.campus.platform.module.idle.vo.IdleItemVO;
import com.campus.platform.module.idle.vo.IdleGuideCard;
import com.campus.platform.module.idle.entity.IdleReview;
import com.campus.platform.module.idle.entity.IdleItem;

import com.campus.platform.module.ai.service.IContentAiAuditService;
import com.campus.platform.module.message.service.IMessageService;

import com.campus.platform.module.idle.converter.IdleConverter;
import cn.hutool.core.util.StrUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.common.BizException;
import com.campus.platform.utils.ImageListJson;
import com.campus.platform.utils.ConcurrentPageCount;
import com.campus.platform.utils.ListedImages;
import com.campus.platform.common.Constants;
import com.campus.platform.common.PageResult;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.post.dto.ReviewDTO;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import com.campus.platform.module.ai.gateway.SensitiveWordService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 闲置互换服务（C1）：发布→审核→预约→确认→互评 闭环。
 */
@Service
public class IdleServiceImpl extends ServiceImpl<IdleItemMapper, IdleItem> implements IIdleService {

    @Resource
    private PublicationImages pictures;
    private final ConcurrentPageCount publicCount = new ConcurrentPageCount();
    @Resource
    private IdleItemMapper idleItemMapper;
    @Resource
    private IdleAppointmentMapper appointmentMapper;
    @Resource
    private IdleReviewMapper reviewMapper;
    @Resource
    private UserMapper userMapper;
    @Resource
    private IMessageService messageService;
    @Resource
    private SensitiveWordService sensitiveWordService;
    @Resource
    private IContentAiAuditService contentAiAuditService;
    @Resource
    private IIdleHandoffService handoffs;

    @Value("${CAMPUS_ADMIN_ASSISTANT_ENABLED:false}")
    private boolean versionedAudit;

    /** 发布闲置（进入待审核） */
    @Override
    public IdleItem publish(Long userId, IdlePublishDTO dto) {
        if (sensitiveWordService.contains(dto.getTitle()) || sensitiveWordService.contains(dto.getDescription())) {
            throw new BizException(ResultCode.SENSITIVE_WORD);
        }
        IdleItem item = new IdleItem();
        item.setUserId(userId);
        item.setTitle(dto.getTitle());
        item.setDescription(dto.getDescription());
        item.setImages(ImageListJson.forPublication(dto.getImages(), 9));
        item.setExpectItem(dto.getExpectItem());
        item.setCategory(dto.getCategory());
        item.setAuditStatus(Constants.AUDIT_PENDING);
        item.setStatus(Constants.IDLE_ON_SHELF);
        item.setViewCount(0);
        pictures.persist(userId, Constants.BIZ_IDLE, dto.getImages(),
                () -> idleItemMapper.insert(item), item::getId);
        if (versionedAudit) {
            String revision = UUID.randomUUID().toString();
            int marked = idleItemMapper.update(null, new UpdateWrapper<IdleItem>().eq("id", item.getId())
                    .eq("audit_status", Constants.AUDIT_PENDING).isNull("audit_revision").set("audit_revision", revision));
            if (marked == 1) auditIdle(item, revision);
            else return idleItemMapper.selectById(item.getId());
        } else {
            auditIdle(item, null);
        }
        return item;
    }

    /** 列表检索（公开，仅审核通过 + 在架） */
    @Override
    public PageResult<IdleItemVO> list(String keyword, String category, int pageNum, int pageSize) {
        var query = onShelf()
                .and(StrUtil.isNotBlank(keyword), w -> w
                        .like(IdleItem::getTitle, keyword)
                        .or().like(IdleItem::getDescription, keyword))
                .eq(StrUtil.isNotBlank(category), IdleItem::getCategory, category);
        boolean unfiltered = StrUtil.isBlank(keyword) && StrUtil.isBlank(category);
        Page<IdleItem> paging = publicCount.page(pageNum, pageSize, unfiltered, () -> idleItemMapper.selectCount(query));
        Page<IdleItem> page = idleItemMapper.selectPage(paging, query.orderByDesc(IdleItem::getId));
        return toPage(page, true);
    }

    @Override
    public List<IdleGuideCard> guideSearch(Long uid, String keyword, String category, String exchange, int limit) {
        var query = onShelf().select(IdleItem::getId, IdleItem::getUserId, IdleItem::getTitle, IdleItem::getDescription,
                        IdleItem::getExpectItem, IdleItem::getCategory, IdleItem::getStatus)
                .and(StrUtil.isNotBlank(keyword), w -> w.like(IdleItem::getTitle, escapeLike(keyword))
                        .or().like(IdleItem::getDescription, escapeLike(keyword)))
                .eq(StrUtil.isNotBlank(category), IdleItem::getCategory, category)
                .like(StrUtil.isNotBlank(exchange), IdleItem::getExpectItem, escapeLike(exchange))
                .orderByDesc(IdleItem::getId);
        return idleItemMapper.selectPage(new Page<>(1, Math.max(1, Math.min(6, limit)), false), query)
                .getRecords().stream().map(item -> guideCard(uid, item)).toList();
    }

    @Override
    public IdleGuideCard guideDetail(Long uid, long itemId) {
        var card = guideCards(uid, List.of(itemId)).get(0);
        if (!card.isVisible()) {
            throw new BizException(ResultCode.NOT_FOUND, "闲置不存在或暂不可见");
        }
        return card;
    }

    @Override
    public List<IdleGuideCard> guideCards(Long uid, List<Long> itemIds) {
        if (itemIds.isEmpty()) {
            return List.of();
        }
        var visible = idleItemMapper.selectList(new LambdaQueryWrapper<IdleItem>()
                .select(IdleItem::getId, IdleItem::getUserId, IdleItem::getTitle, IdleItem::getDescription,
                        IdleItem::getExpectItem, IdleItem::getCategory, IdleItem::getStatus)
                .in(IdleItem::getId, itemIds).eq(IdleItem::getAuditStatus, Constants.AUDIT_PASS))
                .stream().collect(Collectors.toMap(IdleItem::getId, item -> guideCard(uid, item)));
        return itemIds.stream().map(id -> visible.getOrDefault(id,
                new IdleGuideCard(id, "物品已不可见", null, null, null, null, false, null))).toList();
    }

    private LambdaQueryWrapper<IdleItem> onShelf() {
        return new LambdaQueryWrapper<IdleItem>().eq(IdleItem::getAuditStatus, Constants.AUDIT_PASS)
                .eq(IdleItem::getStatus, Constants.IDLE_ON_SHELF);
    }

    private IdleGuideCard guideCard(Long uid, IdleItem item) {
        boolean owned = Objects.equals(uid, item.getUserId());
        String description = item.getDescription();
        if (description != null && description.codePointCount(0, description.length()) > 500) {
            description = description.substring(0, description.offsetByCodePoints(0, 500)) + "…";
        }
        return new IdleGuideCard(item.getId(), item.getTitle(), item.getCategory(), item.getExpectItem(), description,
                item.getStatus(), owned, !owned && Objects.equals(item.getStatus(), Constants.IDLE_ON_SHELF)
                        ? item.getUserId() : null);
    }

    private String escapeLike(String value) {
        return value == null ? null : value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    /** 详情（浏览数+1；待审内容仅本人/管理员可见） */
    @Override
    public IdleDetailVO detail(Long id, Long currentUid) {
        IdleItem item = idleItemMapper.selectById(id);
        if (item == null) {
            throw new BizException(ResultCode.NOT_FOUND, "物品不存在或已删除");
        }
        boolean isOwner = currentUid != null && currentUid.equals(item.getUserId());
        if (item.getAuditStatus() != Constants.AUDIT_PASS && !isOwner) {
            throw new BizException(ResultCode.AUDIT_PENDING);
        }
        // 浏览数自增
        item.setViewCount(item.getViewCount() + 1);
        idleItemMapper.incrementViewCount(id);

        IdleDetailVO detail = IdleConverter.INSTANCE.toDetailVO(toVO(item));
        detail.setIsOwner(isOwner);
        // 当前用户对该物品的进行中预约
        if (currentUid != null && !isOwner) {
            IdleAppointment myAppointment = appointmentMapper.selectOne(new LambdaQueryWrapper<IdleAppointment>()
                    .eq(IdleAppointment::getItemId, id)
                    .eq(IdleAppointment::getBuyerId, currentUid)
                    .in(IdleAppointment::getStatus, Constants.APPOINT_PENDING, Constants.APPOINT_ACCEPTED), false);
            detail.setMyAppointmentId(myAppointment == null ? null : myAppointment.getId());
        }
        // 卖家查看待确认或已接受的预约。
        if (isOwner) {
            IdleAppointment pending = appointmentMapper.selectOne(new LambdaQueryWrapper<IdleAppointment>()
                    .eq(IdleAppointment::getItemId, id)
                    .in(IdleAppointment::getStatus, Constants.APPOINT_PENDING, Constants.APPOINT_ACCEPTED), false);
            if (pending != null) {
                User buyer = userMapper.selectById(pending.getBuyerId());
                PendingAppointmentVO pv = new PendingAppointmentVO();
                pv.setAppointmentId(pending.getId());
                pv.setStatus(pending.getStatus());
                pv.setBuyerNickname(buyer == null ? "校园用户" : buyer.getNickname());
                pv.setBuyerAvatar(buyer == null ? null : buyer.getAvatar());
                pv.setMessage(pending.getMessage());
                detail.setPendingAppointment(pv);
            }
        }
        // 当前用户可评价的已完成预约（买/卖双方都可评价）
        if (currentUid != null) {
            IdleAppointment reviewable = appointmentMapper.selectOne(new LambdaQueryWrapper<IdleAppointment>()
                    .eq(IdleAppointment::getItemId, id)
                    .eq(IdleAppointment::getStatus, Constants.APPOINT_FINISHED)
                    .and(w -> w.eq(IdleAppointment::getBuyerId, currentUid)
                            .or()
                            .eq(IdleAppointment::getSellerId, currentUid)), false);
            if (reviewable != null) {
                detail.setReviewAppointmentId(reviewable.getId());
                Long reviewed = reviewMapper.selectCount(new LambdaQueryWrapper<IdleReview>()
                        .eq(IdleReview::getAppointmentId, reviewable.getId())
                        .eq(IdleReview::getFromUserId, currentUid));
                detail.setReviewed(reviewed != null && reviewed > 0);
            }
        }
        // 卖家平均评分
        List<IdleReview> reviews = reviewMapper.selectList(new LambdaQueryWrapper<IdleReview>()
                .eq(IdleReview::getToUserId, item.getUserId()));
        detail.setSellerAvgScore(reviews.isEmpty() ? null :
                reviews.stream().mapToInt(IdleReview::getScore).average().orElse(0));
        return detail;
    }

    /** 编辑（仅本人，编辑后重新待审） */
    @Override
    public IdleItem update(Long userId, Long id, IdlePublishDTO dto) {
        IdleItem item = checkOwner(userId, id);
        item.setTitle(dto.getTitle());
        item.setDescription(dto.getDescription());
        item.setImages(ImageListJson.forPublication(dto.getImages(), 9));
        item.setExpectItem(dto.getExpectItem());
        item.setCategory(dto.getCategory());
        item.setAuditStatus(Constants.AUDIT_PENDING);
        item.setAuditReason(null);
        item.setAiRiskLevel(null);
        item.setAiAuditReason(null);
        item.setAiAuditTime(null);
        item.setAuditSource("manual");
        String revision = versionedAudit ? UUID.randomUUID().toString() : null;
        pictures.persist(userId, Constants.BIZ_IDLE, dto.getImages(),
                () -> idleItemMapper.update(null, new UpdateWrapper<IdleItem>().eq("id", id).eq("user_id", userId)
                .set("title", item.getTitle()).set("description", item.getDescription()).set("images", item.getImages())
                .set("expect_item", item.getExpectItem()).set("category", item.getCategory())
                .set("audit_status", Constants.AUDIT_PENDING).set("audit_reason", null)
                .set("ai_risk_level", null).set("ai_audit_reason", null).set("ai_audit_time", null).set("audit_source", "manual")
                .set(revision != null, "audit_revision", revision)), item::getId);
        auditIdle(item, revision);
        return item;
    }

    private void auditIdle(IdleItem item, String revision) {
        if (revision == null) {
            contentAiAuditService.audit(Constants.BIZ_IDLE, item, item.getUserId(), item.getTitle(), item.getDescription());
        } else {
            contentAiAuditService.audit(Constants.BIZ_IDLE, item, item.getUserId(), item.getTitle(), item.getDescription(), revision);
        }
    }

    /** 下架（仅本人） */
    @Override
    public void offline(Long userId, Long id) {
        checkOwner(userId, id);
        if (idleItemMapper.changeListing(id, Constants.IDLE_ON_SHELF, Constants.IDLE_OFF_SHELF, false) != 1) {
            throw new BizException(ResultCode.BAD_REQUEST, "仅可下架没有有效预约或成交记录的在架物品");
        }
    }

    /** 重新上架（仅本人；需审核通过且非已成交） */
    @Override
    public void relist(Long userId, Long id) {
        IdleItem item = checkOwner(userId, id);
        if (item.getAuditStatus() != Constants.AUDIT_PASS) {
            throw new BizException(ResultCode.AUDIT_PENDING, "物品未通过审核，无法上架");
        }
        if (item.getStatus() == Constants.IDLE_FINISHED) {
            throw new BizException(ResultCode.BAD_REQUEST, "已成交的物品不可重新上架");
        }
        if (item.getStatus() == Constants.IDLE_ON_SHELF) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "物品已在架上");
        }
        if (idleItemMapper.changeListing(id, Constants.IDLE_OFF_SHELF, Constants.IDLE_ON_SHELF, true) != 1) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "物品状态已变化，请刷新后重试");
        }
    }

    /** 我的发布 */
    @Override
    public PageResult<IdleItemVO> myList(Long userId, int pageNum, int pageSize) {
        Page<IdleItem> page = idleItemMapper.selectPage(new Page<>(pageNum, pageSize),
                new LambdaQueryWrapper<IdleItem>()
                        .eq(IdleItem::getUserId, userId)
                        .orderByDesc(IdleItem::getId));
        return toPage(page, false);
    }

    /**
     * 发起预约：物品需在架且审核通过，不能预约自己的物品；预约成功后物品标记"已预约"并通知卖家。
     */
    @Transactional
    @Override
    public IdleAppointment appoint(Long userId, Long itemId, AppointDTO dto) {
        // 先锁定物品，同一物品的预约请求按顺序检查状态。
        IdleItem item = idleItemMapper.lockForAppointment(itemId);
        if (item == null || item.getAuditStatus() != Constants.AUDIT_PASS) {
            throw new BizException(ResultCode.NOT_FOUND, "物品不存在或未通过审核");
        }
        if (item.getUserId().equals(userId)) {
            throw new BizException(ResultCode.BAD_REQUEST, "不能预约自己发布的物品");
        }
        if (item.getStatus() != Constants.IDLE_ON_SHELF) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该物品已被预约或交易完成");
        }
        int claimed = idleItemMapper.changeListing(itemId, Constants.IDLE_ON_SHELF, Constants.IDLE_RESERVED, true);
        if (claimed != 1) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该物品已被其他同学预约，请刷新后重试");
        }

        IdleAppointment appointment = new IdleAppointment();
        appointment.setItemId(itemId);
        appointment.setBuyerId(userId);
        appointment.setSellerId(item.getUserId());
        appointment.setMessage(dto.getMessage());
        appointment.setStatus(Constants.APPOINT_PENDING);
        appointmentMapper.insert(appointment);
        handoffs.register(appointment.getId());

        User buyer = userMapper.selectById(userId);
        messageService.send(item.getUserId(), Constants.MSG_INTERACT,
                "你的闲置有新预约",
                String.format("「%s」想与你互换「%s」，请尽快处理。",
                        buyer == null ? "有用户" : buyer.getNickname(), item.getTitle()),
                Constants.BIZ_IDLE, appointment.getItemId());
        messageService.send(userId, Constants.MSG_INTERACT,
                "预约已提交",
                String.format("你对「%s」的预约已提交，等待发布者确认。", item.getTitle()),
                Constants.BIZ_IDLE, appointment.getItemId());
        return appointment;
    }

    /** 卖家接受/拒绝预约 */
    @Transactional
    @Override
    public void handleAppoint(Long userId, Long appointId, boolean accept) {
        IdleAppointment appointment = lockAppointment(appointId);
        if (!appointment.getSellerId().equals(userId)) {
            throw new BizException(ResultCode.FORBIDDEN, "只有物品发布者可以处理预约");
        }
        if (appointment.getStatus() != Constants.APPOINT_PENDING) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "该预约已处理");
        }
        appointment.setStatus(accept ? Constants.APPOINT_ACCEPTED : Constants.APPOINT_REJECTED);
        appointmentMapper.updateById(appointment);
        // 拒绝则物品恢复在架
        if (!accept) {
            idleItemMapper.updateAvailability(appointment.getItemId(), Constants.IDLE_ON_SHELF, Constants.IDLE_RESERVED, false);
        }
        IdleItem item = idleItemMapper.selectById(appointment.getItemId());
        messageService.send(appointment.getBuyerId(), Constants.MSG_INTERACT,
                accept ? "预约已被接受" : "预约已被拒绝",
                String.format("你对「%s」的预约%s。",
                        item == null ? "物品" : item.getTitle(), accept ? "已被接受，请线下完成互换" : "已被拒绝"),
                Constants.BIZ_IDLE, appointment.getItemId());
    }

    @Transactional
    @Override
    public void cancelAppoint(Long userId, Long appointId) {
        IdleAppointment appointment = lockAppointment(appointId);
        boolean buyer = appointment.getBuyerId().equals(userId);
        if (!buyer && !appointment.getSellerId().equals(userId)) {
            throw new BizException(ResultCode.FORBIDDEN, "无权操作该预约");
        }
        int status = appointment.getStatus();
        if (status == Constants.APPOINT_CANCELLED) {
            return;
        }
        boolean accepted = status == Constants.APPOINT_ACCEPTED;
        boolean canCancel = status == Constants.APPOINT_PENDING
                || (accepted && !handoffs.hasCompletionConfirmation(appointId));
        if (!canCancel) {
            throw new BizException(ResultCode.BAD_REQUEST, "当前预约不可取消");
        }
        appointment.setStatus(Constants.APPOINT_CANCELLED);
        appointmentMapper.updateById(appointment);
        idleItemMapper.releaseReservation(appointment.getItemId());
        Long other = buyer ? appointment.getSellerId() : appointment.getBuyerId();
        messageService.send(other, Constants.MSG_INTERACT, "闲置预约已取消",
                "对方取消了预约，原交接安排已失效。", Constants.BIZ_IDLE, appointment.getItemId());
    }

    /** 完成交接。新增预约在双方确认后才完成，旧预约保持原流程。 */
    @Transactional
    @Override
    public void finishAppoint(Long userId, Long appointId) {
        IdleAppointment appointment = lockAppointment(appointId);
        if (!appointment.getBuyerId().equals(userId) && !appointment.getSellerId().equals(userId)) {
            throw new BizException(ResultCode.FORBIDDEN, "无权操作该预约");
        }
        if (appointment.getStatus() != Constants.APPOINT_ACCEPTED) {
            throw new BizException(ResultCode.BAD_REQUEST, "预约未处于已接受状态");
        }
        boolean handoffComplete = handoffs.markDone(appointment, userId);
        if (!handoffComplete) {
            return;
        }
        appointment.setStatus(Constants.APPOINT_FINISHED);
        appointmentMapper.updateById(appointment);
        idleItemMapper.updateAvailability(appointment.getItemId(), Constants.IDLE_FINISHED, null, false);
        Long other = appointment.getBuyerId().equals(userId) ? appointment.getSellerId() : appointment.getBuyerId();
        messageService.send(other, Constants.MSG_INTERACT, "互换已完成",
                "一笔闲置互换已确认完成，快去互评吧。", Constants.BIZ_IDLE, appointment.getItemId());
    }

    /** 互评（1-5分+评语，联合唯一索引防重复） */
    @Override
    public void review(Long userId, Long appointId, ReviewDTO dto) {
        IdleAppointment appointment = getAppointment(appointId);
        if (appointment.getStatus() != Constants.APPOINT_FINISHED) {
            throw new BizException(ResultCode.BAD_REQUEST, "交易完成后才能评价");
        }
        Long toUserId;
        if (appointment.getBuyerId().equals(userId)) {
            toUserId = appointment.getSellerId();
        } else if (appointment.getSellerId().equals(userId)) {
            toUserId = appointment.getBuyerId();
        } else {
            throw new BizException(ResultCode.FORBIDDEN, "无权评价该预约");
        }
        Long exist = reviewMapper.selectCount(new LambdaQueryWrapper<IdleReview>()
                .eq(IdleReview::getAppointmentId, appointId)
                .eq(IdleReview::getFromUserId, userId));
        if (exist > 0) {
            throw new BizException(ResultCode.DUPLICATE_OPERATION, "你已评价过本次互换");
        }
        IdleReview review = new IdleReview();
        review.setAppointmentId(appointId);
        review.setFromUserId(userId);
        review.setToUserId(toUserId);
        review.setScore(dto.getScore());
        review.setContent(dto.getContent());
        reviewMapper.insert(review);
        messageService.send(toUserId, Constants.MSG_INTERACT, "收到新的互评",
                "你收到了一条闲置互换评价，快去查看对方的反馈吧。",
                Constants.BIZ_IDLE, appointment.getItemId());
    }

    /** 我的预约（买/卖双向） */
    @Override
    public PageResult<AppointmentVO> myAppointments(Long userId, String role, int pageNum, int pageSize) {
        return myAppointments(userId, role, pageNum, pageSize, null);
    }

    @Override
    public PageResult<AppointmentVO> myAppointments(Long userId, String role, int pageNum, int pageSize, Long appointmentId) {
        Page<IdleAppointment> page = appointmentMapper.selectPage(new Page<>(pageNum, pageSize),
                new LambdaQueryWrapper<IdleAppointment>()
                        .eq(appointmentId != null, IdleAppointment::getId, appointmentId)
                        .eq("buyer".equals(role), IdleAppointment::getBuyerId, userId)
                        .eq("seller".equals(role), IdleAppointment::getSellerId, userId)
                        .and(!"buyer".equals(role) && !"seller".equals(role), q -> q
                                .eq(IdleAppointment::getBuyerId, userId).or().eq(IdleAppointment::getSellerId, userId))
                        .orderByDesc(IdleAppointment::getId));
        List<IdleAppointment> records = page.getRecords();
        // 批量取物品与用户信息
        Map<Long, IdleItem> itemMap = records.isEmpty() ? Map.of() :
                idleItemMapper.selectBatchIds(records.stream().map(IdleAppointment::getItemId).toList())
                        .stream().collect(Collectors.toMap(IdleItem::getId, Function.identity()));
        List<Long> uids = records.stream()
                .flatMap(a -> java.util.stream.Stream.of(a.getBuyerId(), a.getSellerId()))
                .distinct().toList();
        Map<Long, User> userMap = uids.isEmpty() ? Map.of() :
                userMapper.selectBatchIds(uids).stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));
        // 当前用户已评价的预约
        Map<Long, Boolean> reviewedMap = records.isEmpty() ? Map.of() :
                reviewMapper.selectList(new LambdaQueryWrapper<IdleReview>()
                        .eq(IdleReview::getFromUserId, userId)
                        .in(IdleReview::getAppointmentId, records.stream().map(IdleAppointment::getId).toList()))
                        .stream().collect(Collectors.toMap(IdleReview::getAppointmentId, r -> true));

        return PageResult.of(page, a -> {
            AppointmentVO vo = IdleConverter.INSTANCE.toAppointmentVO(a);
            IdleItem item = itemMap.get(a.getItemId());
            vo.setItemTitle(item == null ? "物品已删除" : item.getTitle());
            vo.setItemImage(ImageListJson.firstImage(item == null ? null : item.getImages()));
            User buyer = userMap.get(a.getBuyerId());
            User seller = userMap.get(a.getSellerId());
            vo.setBuyerNickname(buyer == null ? "" : buyer.getNickname());
            vo.setSellerNickname(seller == null ? "" : seller.getNickname());
            vo.setReviewed(reviewedMap.getOrDefault(a.getId(), false));
            return vo;
        });
    }

    // ---------- 内部方法 ----------

    private IdleAppointment lockAppointment(long id) {
        IdleAppointment appointment = appointmentMapper.selectForUpdate(id);
        if (appointment == null) throw new BizException(ResultCode.NOT_FOUND, "预约不存在");
        return appointment;
    }

    private IdleAppointment getAppointment(Long id) {
        IdleAppointment appointment = appointmentMapper.selectById(id);
        if (appointment == null) {
            throw new BizException(ResultCode.NOT_FOUND, "预约不存在");
        }
        return appointment;
    }

    private IdleItem checkOwner(Long userId, Long id) {
        IdleItem item = idleItemMapper.selectById(id);
        if (item == null) {
            throw new BizException(ResultCode.NOT_FOUND, "物品不存在");
        }
        if (!item.getUserId().equals(userId)) {
            throw new BizException(ResultCode.FORBIDDEN, "只能操作自己发布的物品");
        }
        return item;
    }

    private PageResult<IdleItemVO> toPage(Page<IdleItem> page, boolean compactImages) {
        Map<Long, User> publishers = userMapper.findPublisherProfiles(
                page.getRecords().stream().map(IdleItem::getUserId).distinct().toList());
        return PageResult.of(page, item -> {
            var card = toVO(item, publishers.get(item.getUserId()));
            if (compactImages) {
                card.setImageList(ListedImages.urls("idle", item.getId(), card.getImageList()));
                card.setImages(ImageListJson.toJson(card.getImageList()));
                card.setPublisherAvatar(ListedImages.avatar(item.getUserId(), card.getPublisherAvatar()));
            }
            return card;
        });
    }

    private IdleItemVO toVO(IdleItem item) {
        return toVO(item, userMapper.selectById(item.getUserId()));
    }

    private IdleItemVO toVO(IdleItem item, User publisher) {
        IdleItemVO vo = IdleConverter.INSTANCE.toItemVO(item);
        vo.setImageList(ImageListJson.parseJson(item.getImages()));
        vo.setPublisherNickname(publisher == null ? "" : publisher.getNickname());
        vo.setPublisherAvatar(publisher == null ? null : publisher.getAvatar());
        return vo;
    }
}
