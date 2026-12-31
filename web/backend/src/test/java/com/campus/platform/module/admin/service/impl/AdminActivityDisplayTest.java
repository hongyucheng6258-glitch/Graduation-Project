package com.campus.platform.module.admin.service.impl;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.activity.mapper.ActivityMemberMapper;
import com.campus.platform.module.activity.service.ActivityWaitlist;
import com.campus.platform.module.user.mapper.UserMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminActivityDisplayTest {
    @InjectMocks AuditServiceImpl service;
    @Mock ActivityMapper activities;
    @Mock UserMapper users;
    @Mock ActivityMemberMapper members;
    @Mock ActivityWaitlist waitlist;
    @Spy ObjectMapper json = new ObjectMapper().findAndRegisterModules();

    @Test
    void closingAndHeldSeatsMatchStudentStatusWithoutChangingOffShelfFlag() {
        Activity closed = activity(11L);
        closed.setSignupDeadline(LocalDateTime.of(2000,1,1,0,0));
        Activity full = activity(12L);
        full.setMaxMembers(3);
        Page<Activity> page = new Page<>(1,10,2);
        page.setRecords(List.of(closed,full));
        when(activities.selectPage(any(Page.class), any())).thenReturn(page);
        lenient().when(members.capacityByActivities(List.of(11L,12L))).thenReturn(Map.of(
                12L, new ActivityMemberMapper.ActivityCapacity(12L,1,1)));
        lenient().when(waitlist.activeOffersByActivity(any(),any())).thenReturn(Map.of(12L,1L));
        var rows = service.allList("activity",null,null,1,10).getList();
        assertThat(((Map<?,?>) rows.get(0)).get("displayStatusText")).isEqualTo("报名已截止");
        assertThat(((Map<?,?>) rows.get(1)).get("displayStatusText")).isEqualTo("已满员");
        assertThat(full.getStatus()).isEqualTo(0);
    }

    private Activity activity(long id) {
        Activity a = new Activity();
        a.setId(id);
        a.setUserId(7L);
        a.setStatus(0);
        a.setAuditStatus(1);
        return a;
    }
}
