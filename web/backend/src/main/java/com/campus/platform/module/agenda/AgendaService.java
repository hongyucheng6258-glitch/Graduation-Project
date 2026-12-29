package com.campus.platform.module.agenda;

import com.campus.platform.common.*;
import com.campus.platform.module.activity.service.IActivityScheduleService;
import com.campus.platform.module.agenda.mapper.AgendaMapper;
import com.campus.platform.module.agenda.mapper.AgendaMapper.*;
import com.campus.platform.module.ai.mapper.WrongQuestionMapper;
import com.campus.platform.module.chat.mapper.UserBlockMapper;
import com.campus.platform.module.message.service.IMessageService;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static com.campus.platform.module.activity.service.IActivityScheduleService.CAMPUS_ZONE;

@Service
@RequiredArgsConstructor
public class AgendaService {
    private final AgendaMapper plans;
    private final IActivityScheduleService activities;
    private final WrongQuestionMapper questions;
    private final UserBlockMapper blocks;
    private final IMessageService messages;

    public record Plan(@NotBlank @Pattern(regexp="course|exam|study|personal") String kind,
                       @NotBlank @Size(max=80) String title, @Size(max=128) String location,
                       @NotNull LocalDateTime startTime, @NotNull LocalDateTime endTime, Long partnerId) {}
    public record Week(LocalDate from, LocalDate through, List<IActivityScheduleService.Entry> entries,
                       List<Task> tasks, long reviewCount, List<Suggestion> suggestions) {}

    public Week week(long uid) {
        var schedule = activities.schedule(uid);
        var now = LocalDateTime.now(CAMPUS_ZONE);
        var end = schedule.through().plusDays(1).atStartOfDay();
        var tasks = new ArrayList<>(plans.offers(uid, now));
        tasks.addAll(plans.timed(uid, now, end));
        var picks = plans.suggested(uid, now, end).stream()
            .filter(a -> schedule.entries().stream().noneMatch(e -> overlaps(a.startTime(), a.endTime(), e.startTime(), e.endTime())))
            .filter(a -> tasks.stream().noneMatch(t -> t.blocking() && overlaps(a.startTime(), a.endTime(), t.startTime(), t.endTime())))
            .limit(8).toList();
        return new Week(schedule.from(),schedule.through(),schedule.entries(),tasks,
                questions.statistics(uid,now).getTodayPending(),picks);
    }

    public List<PrivatePlan> personal(long uid,int page) {
        if (page<1) throw invalid("请选择有效的页码");
        return plans.personal(uid,LocalDateTime.now(CAMPUS_ZONE),50L*(page-1));
    }

    static boolean overlaps(LocalDateTime a, LocalDateTime b, LocalDateTime start, LocalDateTime end) {
        return start != null && end != null && a.isBefore(end) && b.isAfter(start);
    }

    @Transactional
    public int create(long uid, List<Plan> batch) {
        var now = LocalDateTime.now(CAMPUS_ZONE);
        for (var p : batch) {
            if (!p.startTime().isBefore(p.endTime()) || !p.endTime().isAfter(now)
                    || p.startTime().isAfter(now.plusYears(1)) || p.endTime().isAfter(p.startTime().plusDays(1))) {
                throw invalid("请填写未来一年内的日程，每项不超过一天，结束时间须晚于开始时间");
            }
            long peer = 0;
            if ("study".equals(p.kind())) {
                if (p.partnerId()==null || batch.size()!=1 || p.startTime().isAfter(now.toLocalDate().plusDays(7).atStartOfDay().minusSeconds(1))
                        || p.startTime().isBefore(now)) throw invalid("请选择未来七天的自习时间");
                Long to = plans.peer(p.partnerId());
                if (to==null || to==uid || blocks.countEitherDirection(uid, to)>0) throw invalid("暂时无法邀请该同学");
                peer = to;
            }
            try {
                plans.add(uid,peer,p,peer==0 ? 1 : 0);
            } catch (DuplicateKeyException e) {
                throw invalid("已有相同安排，请移除重复项后重试。本次没有新增日程。");
            }
            if (peer!=0) messages.send(peer,Constants.MSG_INTERACT,"收到自习邀请",
                    "请在校园日程中查看自习目标、地点和时间。","agenda",null);
        }
        return batch.size();
    }

    @Transactional
    public void change(long uid, long id, String action) {
        var row=plans.lock(id);
        if (row==null || (row.ownerId()!=uid && row.peerId()!=uid)) throw invalid("这项安排已不可用");
        var now=LocalDateTime.now(CAMPUS_ZONE);
        long other=row.ownerId()==uid ? row.peerId() : row.ownerId();
        switch (action) {
            case "accept" -> {
                if (uid!=row.peerId() || row.accepted()!=0 || !row.starts().isAfter(now) ||
                        blocks.countEitherDirection(uid,other)>0) throw invalid("邀请已失效");
                plans.accept(id);
                messages.send(other,Constants.MSG_INTERACT,"自习邀请已接受","请在校园日程中查看约定。","agenda",id);
            }
            case "cancel" -> {
                plans.remove(id);
                if (other!=0) messages.send(other,Constants.MSG_INTERACT,"自习安排已取消",
                        row.starts().toString().replace('T',' ')+" 的自习已取消。","agenda",id);
            }
            case "check" -> {
                if (row.peerId()==0 || row.accepted()!=1 || now.isBefore(row.starts()) || !now.isBefore(row.ends()))
                    throw invalid("请在约定的自习时间内打卡");
                plans.checkIn(uid,id);
            }
            default -> throw invalid("未知操作");
        }
    }

    private BizException invalid(String message) { return new BizException(ResultCode.BAD_REQUEST,message); }
}
