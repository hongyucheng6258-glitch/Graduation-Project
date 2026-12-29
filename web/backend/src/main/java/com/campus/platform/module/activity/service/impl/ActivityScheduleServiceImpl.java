package com.campus.platform.module.activity.service.impl;

import com.campus.platform.module.activity.service.IActivityScheduleService;
import jakarta.annotation.Resource;
import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.activity.mapper.ActivityScheduleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

@Service
public class ActivityScheduleServiceImpl implements IActivityScheduleService {

    @Resource
    private ActivityScheduleMapper schedules;
    @Resource
    private ActivityMapper activities;
    @Resource
    private com.campus.platform.module.agenda.mapper.AgendaMapper agenda;

    @Override
    public Schedule schedule(Long userId) {
        LocalDateTime now = LocalDateTime.now(CAMPUS_ZONE);
        LocalDate today = now.toLocalDate();
        LocalDate through = today.plusDays(6);
        var entries = schedules.findUpcoming(userId, Constants.MEMBER_PENDING, Constants.MEMBER_APPROVED,
                Constants.AUDIT_PASS, Constants.ACTIVITY_SIGNING, Constants.ACTIVITY_FULL,
                through.plusDays(1).atStartOfDay(), now);
        return new Schedule(today, through, entries);
    }

    @Override
    public ConflictCheck conflicts(Long userId, Long activityId) {
        Activity target = activities.selectById(activityId);
        if (target == null || !Integer.valueOf(Constants.AUDIT_PASS).equals(target.getAuditStatus())
                || Integer.valueOf(Constants.ACTIVITY_OFF).equals(target.getStatus())) {
            throw new BizException(ResultCode.NOT_FOUND, "活动不可查看");
        }
        LocalDateTime start = target.getStartTime();
        LocalDateTime end = target.getEndTime();
        if (start == null || end == null || !start.isBefore(end)) {
            return new ConflictCheck(false, List.of());
        }

        var entries = schedules.findOverlaps(userId, Constants.MEMBER_APPROVED,
                Constants.AUDIT_PASS, Constants.ACTIVITY_SIGNING, Constants.ACTIVITY_FULL, activityId, end, start);
        List<Conflict> conflicts = new ArrayList<>();
        for (Entry entry : entries) {
            LocalDateTime overlapStart = entry.startTime().isAfter(start) ? entry.startTime() : start;
            LocalDateTime overlapEnd = entry.endTime().isBefore(end) ? entry.endTime() : end;
            long seconds = Duration.between(overlapStart, overlapEnd).getSeconds();
            conflicts.add(new Conflict(entry.activityId(), entry.title(), entry.startTime(), entry.endTime(), seconds));
        }
        for (var task : agenda.timed(userId,start,end)) {
            if (!task.blocking()) continue;
            var left = task.startTime().isAfter(start) ? task.startTime() : start;
            var right = task.endTime().isBefore(end) ? task.endTime() : end;
            String title = ("handoff".equals(task.kind()) ? "交接（预留15分钟）· " : "") + task.title();
            conflicts.add(new Conflict(null,title,task.startTime(),task.endTime(),Duration.between(left,right).getSeconds()));
        }
        return new ConflictCheck(true, conflicts);
    }

}
