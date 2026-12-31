package com.campus.platform.module.ai.service;

import com.campus.platform.module.ai.dto.AssistComposeDTO;
import com.campus.platform.module.ai.gateway.IAiGatewayService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AiAssistFactsTest {
    @InjectMocks AiAssistServiceImpl service;
    @Mock IAiGatewayService gateway;
    @Spy ObjectMapper json = new ObjectMapper();

    @Test
    void inventedLogisticsMustNotBeOfferedForPublication() {
        var dto = new AssistComposeDTO();
        dto.setType("post");
        dto.setTopic("三鉴湖读书会，请带一本喜欢的书");
        dto.setExtra("1月10日 14:00 图文信息中心");
        when(gateway.isAiConfigured()).thenReturn(true);
        when(gateway.internalChat(eq(1L),anyString(),anyString(),isNull())).thenReturn(
                "{\"title\":\"读书会\",\"content\":\"三鉴湖读书会。每人三分钟，现场备有热水，不用准备PPT或讲稿。\"}",
                "{\"title\":\"读书会\",\"content\":\"三鉴湖读书会，欢迎带一本喜欢的书！\"}");
        var safe = service.compose(1L, dto);
        assertThat(safe.get("content").toString()).contains("图文信息中心").doesNotContain("热水","三分钟","PPT");
        assertThat(safe.get("needsReview")).isEqualTo(true);
        assertThat(service.compose(1L,dto).get("content")).isEqualTo("三鉴湖读书会，欢迎带一本喜欢的书！");
    }
}
