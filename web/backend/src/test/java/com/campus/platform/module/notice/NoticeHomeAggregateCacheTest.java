package com.campus.platform.module.notice;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.admin.service.impl.AdminNoticeServiceImpl;
import com.campus.platform.module.idle.mapper.IdleItemMapper;
import com.campus.platform.module.lostfound.mapper.LostFoundMapper;
import com.campus.platform.module.notice.entity.Notice;
import com.campus.platform.module.notice.mapper.NoticeMapper;
import com.campus.platform.module.notice.service.impl.NoticeServiceImpl;
import com.campus.platform.module.site.vo.HomeAggregateVO;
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
import org.springframework.test.util.ReflectionTestUtils;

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

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("首页聚合缓存与管理端公告失效")
class NoticeHomeAggregateCacheTest {

    @Mock private NoticeMapper noticeMapper;
    @Mock private IdleItemMapper idleItemMapper;
    @Mock private ActivityMapper activityMapper;
    @Mock private LostFoundMapper lostFoundMapper;
    @Mock private RedisCache redisCache;

    @InjectMocks
    private NoticeServiceImpl noticeService;

    @InjectMocks
    private AdminNoticeServiceImpl adminNoticeService;

    private final Map<String, Object> store = new HashMap<>();

    @BeforeEach
    @SuppressWarnings("unchecked")
    void stubCache() {
        ReflectionTestUtils.setField(noticeService, "baseMapper", noticeMapper);
        when(redisCache.get(anyString(), any(), any(), any())).thenAnswer(inv -> {
            String key = inv.getArgument(0);
            Supplier<Object> loader = inv.getArgument(3);
            return store.computeIfAbsent(key, k -> loader.get());
        });
    }

    @Test
    @DisplayName("首页聚合第二次读取走缓存，不再重复 4 次查询")
    void homeAggregate_shouldHitCacheOnSecondCall() {
        when(noticeMapper.selectPage(any(), any())).thenReturn(new Page<>());
        when(idleItemMapper.selectPage(any(), any())).thenReturn(new Page<>());
        when(activityMapper.selectPage(any(), any())).thenReturn(new Page<>());
        when(lostFoundMapper.selectPage(any(), any())).thenReturn(new Page<>());

        HomeAggregateVO first = noticeService.homeAggregate();
        HomeAggregateVO second = noticeService.homeAggregate();

        assertThat(first).isNotNull();
        assertThat(second).isNotNull();
        verify(noticeMapper, times(1)).selectPage(any(), any());
        verify(idleItemMapper, times(1)).selectPage(any(), any());
        verify(activityMapper, times(1)).selectPage(any(), any());
        verify(lostFoundMapper, times(1)).selectPage(any(), any());
    }

    @Test
    @DisplayName("管理端发布公告后失效首页聚合缓存，保证发布后即时可见")
    void publishNotice_shouldInvalidateHomeAggregateCache() {
        Notice draft = new Notice();
        draft.setId(7L);
        draft.setStatus(0);
        when(noticeMapper.selectById(7L)).thenReturn(draft);

        adminNoticeService.publish(7L);

        verify(redisCache).invalidate(NoticeServiceImpl.HOME_AGGREGATE_CACHE_KEY);
        verify(noticeMapper).updateById(draft);
    }
}
