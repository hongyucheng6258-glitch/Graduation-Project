package com.campus.platform.module.admin;

import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.admin.service.impl.StatsServiceImpl;
import com.campus.platform.module.admin.vo.StatsChartItemVO;
import com.campus.platform.module.admin.vo.StatsOverviewVO;
import com.campus.platform.module.admin.vo.StatsPieVO;
import com.campus.platform.module.admin.vo.StatsTrendVO;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.campus.platform.module.ai.mapper.AiCallLogMapper;
import com.campus.platform.module.idle.mapper.IdleItemMapper;
import com.campus.platform.module.lostfound.mapper.LostFoundMapper;
import com.campus.platform.module.partner.mapper.StudyPartnerMapper;
import com.campus.platform.module.post.mapper.PostMapper;
import com.campus.platform.module.report.mapper.ReportMapper;
import com.campus.platform.module.user.mapper.UserMapper;
import com.campus.platform.utils.RedisCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 看板接口读缓存：同一 TTL 窗口内重复打开看板不再重复执行聚合 COUNT 查询。
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("StatsService 看板读缓存")
class StatsServiceCacheTest {

    @Mock private UserMapper userMapper;
    @Mock private AiCallLogMapper aiCallLogMapper;
    @Mock private IdleItemMapper idleItemMapper;
    @Mock private ActivityMapper activityMapper;
    @Mock private LostFoundMapper lostFoundMapper;
    @Mock private PostMapper postMapper;
    @Mock private ReportMapper reportMapper;
    @Mock private StudyPartnerMapper studyPartnerMapper;
    @Mock private RedisCache redisCache;

    @InjectMocks
    private StatsServiceImpl statsService;

    private final Map<String, Object> store = new HashMap<>();

    @BeforeEach
    @SuppressWarnings("unchecked")
    void stubCache() {
        when(redisCache.get(anyString(), any(), any(), any())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            Supplier<Object> loader = inv.getArgument(3);
            return store.computeIfAbsent(key, k -> loader.get());
        });
    }

    @Test
    @DisplayName("overview 第二次读取走缓存，不再重复 COUNT")
    void overview_shouldBeServedFromCacheOnSecondCall() {
        when(userMapper.selectCount(any())).thenReturn(10L);
        when(userMapper.countObservedActiveByDay(any(), any())).thenReturn(List.of());
        when(aiCallLogMapper.selectCount(any())).thenReturn(3L);
        when(idleItemMapper.selectCount(any())).thenReturn(1L);
        when(activityMapper.selectCount(any())).thenReturn(2L);
        when(lostFoundMapper.selectCount(any())).thenReturn(3L);
        when(postMapper.selectCount(any())).thenReturn(4L);

        StatsOverviewVO first = statsService.overview();
        StatsOverviewVO second = statsService.overview();

        assertThat(first.getTotalUsers()).isEqualTo(10L);
        assertThat(first.getTodayAiCalls()).isEqualTo(3L);
        assertThat(first.getPendingAudits()).isEqualTo(10L);
        assertThat(second.getTotalUsers()).isEqualTo(10L);
        verify(userMapper, times(1)).selectCount(any());
        verify(redisCache, times(2)).get(anyString(), any(), any(), any());
    }

    @Test
    @DisplayName("pendingCounts 第二次读取走缓存，24 小时待办角标不再重复 10 次 COUNT")
    void pendingCounts_shouldBeServedFromCacheOnSecondCall() {
        when(idleItemMapper.selectCount(any())).thenReturn(1L);
        when(activityMapper.selectCount(any())).thenReturn(1L);
        when(lostFoundMapper.selectCount(any())).thenReturn(0L);
        when(postMapper.selectCount(any())).thenReturn(0L);
        when(studyPartnerMapper.selectCount(any())).thenReturn(0L);
        when(reportMapper.selectCount(any())).thenReturn(2L);

        Map<String, Long> first = statsService.pendingCounts();
        Map<String, Long> second = statsService.pendingCounts();

        assertThat(first.get("idle")).isEqualTo(1L);
        assertThat(first.get("report")).isEqualTo(2L);
        assertThat(second.get("idle")).isEqualTo(1L);
        // idle 自身一次 + ai 子集一次；第二次调用命中缓存后不再增加
        verify(idleItemMapper, times(2)).selectCount(any());
        verify(reportMapper, times(1)).selectCount(any());
    }

    @Test
    @DisplayName("缓存经 JSON 往返后数值仍为 Long，不因反序列化成 Object 而漂移为 Integer")
    void cachedStatsPreserveLongTypesAfterJsonRoundTrip() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        org.mockito.Mockito.doAnswer(inv -> {
            TypeReference<?> type = inv.getArgument(1);
            Supplier<?> loader = inv.getArgument(3);
            String json = mapper.writeValueAsString(loader.get());
            return mapper.readValue(json, type);
        }).when(redisCache).get(anyString(), any(), any(), any());
        when(idleItemMapper.selectCount(null)).thenReturn(5L);
        when(activityMapper.selectCount(null)).thenReturn(4L);
        when(lostFoundMapper.selectCount(null)).thenReturn(3L);
        when(postMapper.selectCount(null)).thenReturn(2L);
        when(aiCallLogMapper.selectCount(null)).thenReturn(1L);
        when(lostFoundMapper.selectCount(any())).thenReturn(1L);
        when(reportMapper.countByReasonType()).thenReturn(List.of(Map.of("reasonType", "spam", "total", 2L)));
        when(userMapper.selectCount(any())).thenReturn(10L);
        when(userMapper.countObservedActiveByDay(any(), any())).thenReturn(List.of());
        when(aiCallLogMapper.countByDay(any(), any())).thenReturn(List.of());
        when(userMapper.countByDay(any(), any())).thenReturn(List.of());

        List<StatsChartItemVO> modules = statsService.moduleStats();
        StatsPieVO pie = statsService.pieStats();
        StatsTrendVO trend = statsService.trend();

        assertThat(modules.get(0).getValue()).isInstanceOf(Long.class).isEqualTo(5L);
        assertThat(pie.getLostStatus().get(0).getValue()).isInstanceOf(Long.class);
        assertThat(pie.getReportTypes().get(0).getValue()).isInstanceOf(Long.class).isEqualTo(2L);
        assertThat(trend.getDates()).hasSize(30);
        assertThat(trend.getAiCalls().get(0)).isInstanceOf(Long.class);
        assertThat(trend.getUserGrowth().get(0)).isInstanceOf(Long.class);
    }

    @Test
    @DisplayName("moduleStats 与 pieStats 也进入缓存")
    void otherStats_shouldUseCache() {
        when(idleItemMapper.selectCount(null)).thenReturn(5L);
        when(activityMapper.selectCount(null)).thenReturn(4L);
        when(lostFoundMapper.selectCount(null)).thenReturn(3L);
        when(postMapper.selectCount(null)).thenReturn(2L);
        when(aiCallLogMapper.selectCount(null)).thenReturn(1L);
        when(lostFoundMapper.selectCount(any())).thenReturn(1L);
        when(reportMapper.selectList(any())).thenReturn(List.of());

        statsService.moduleStats();
        statsService.moduleStats();

        verify(idleItemMapper, times(1)).selectCount(null);
        verify(activityMapper, times(1)).selectCount(null);
    }
}
