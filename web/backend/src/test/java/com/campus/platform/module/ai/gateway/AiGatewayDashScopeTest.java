package com.campus.platform.module.ai.gateway;

import com.campus.platform.common.Constants;
import com.campus.platform.module.ai.entity.AiCallLog;
import com.campus.platform.module.ai.mapper.AiCallLogMapper;
import com.campus.platform.module.ai.mapper.PdfDocumentMapper;
import com.campus.platform.module.ai.mapper.PromptTemplateMapper;
import com.campus.platform.utils.RedisUtils;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * AI 网关走 DashScope 原生协议（Spring AI Alibaba DashScopeChatModel）的真实 HTTP 链路测试。
 */
@DisplayName("AI 网关 DashScope 原生协议")
class AiGatewayDashScopeTest {

    private static final Long UID = 2002L;

    private HttpServer server;
    private final AtomicReference<String> capturedPath = new AtomicReference<>();
    private final AtomicReference<String> capturedBody = new AtomicReference<>();
    private volatile String responseBody;
    private volatile String contentType;

    private IChatMemoryService chatMemoryService;
    private AiCallLogMapper aiCallLogMapper;
    private AiGatewayServiceImpl gateway;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/services/aigc/text-generation/generation", exchange -> {
            capturedPath.set(exchange.getRequestURI().getPath());
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = responseBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", contentType);
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
                output.flush();
            }
        });
        server.start();

        AiConfigHolder configHolder = mock(AiConfigHolder.class);
        chatMemoryService = mock(IChatMemoryService.class);
        SensitiveWordService sensitiveWordService = mock(SensitiveWordService.class);
        PromptTemplateMapper promptTemplateMapper = mock(PromptTemplateMapper.class);
        aiCallLogMapper = mock(AiCallLogMapper.class);
        PdfDocumentMapper pdfDocumentMapper = mock(PdfDocumentMapper.class);
        RedisUtils redisUtils = mock(RedisUtils.class);

        when(configHolder.getBaseUrl()).thenReturn("http://127.0.0.1:" + server.getAddress().getPort());
        when(configHolder.getApiKey()).thenReturn("sk-dashscope");
        when(configHolder.getModel()).thenReturn("qwen-plus");
        when(configHolder.getTemperature()).thenReturn(0.7);
        when(configHolder.getMaxTokens()).thenReturn(2048);
        when(configHolder.getTimeoutMs()).thenReturn(5_000);
        when(configHolder.getRetryTimes()).thenReturn(1);
        when(configHolder.getRateLimitPerDay()).thenReturn(50);
        when(configHolder.get("provider")).thenReturn("dashscope");
        when(sensitiveWordService.contains(anyString())).thenReturn(false);
        when(redisUtils.incr(anyString(), org.mockito.ArgumentMatchers.eq(1L),
                org.mockito.ArgumentMatchers.eq(TimeUnit.DAYS))).thenReturn(1L);
        when(chatMemoryService.getRecentContext(any())).thenReturn(List.of());

        gateway = new AiGatewayServiceImpl(configHolder, chatMemoryService, sensitiveWordService,
                promptTemplateMapper, aiCallLogMapper, pdfDocumentMapper, redisUtils, new SpringAiChatModelFactory());
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    @DisplayName("同步调用应走 DashScope 原生接口并解析回复与 token")
    void chat_shouldUseDashScopeNativeProtocol() {
        contentType = "application/json; charset=utf-8";
        responseBody = "{\"request_id\":\"req-chat\",\"output\":{\"choices\":[{\"finish_reason\":\"stop\","
                + "\"message\":{\"role\":\"assistant\",\"content\":\"千问回答\"}}]},"
                + "\"usage\":{\"input_tokens\":9,\"output_tokens\":15,\"total_tokens\":24}}";

        String answer = gateway.chat(UID, Constants.SCENE_CHAT, "你好", 66L, null);

        assertThat(answer).isEqualTo("千问回答");
        assertThat(capturedPath.get()).isEqualTo("/api/v1/services/aigc/text-generation/generation");
        assertThat(capturedBody.get()).contains("\"model\":\"qwen-plus\"", "你好");
        verify(chatMemoryService).saveMessage(66L, "user", "你好", null);
        verify(chatMemoryService).saveMessage(66L, "assistant", "千问回答", 15);
        var captor = org.mockito.ArgumentCaptor.forClass(AiCallLog.class);
        verify(aiCallLogMapper).insert(captor.capture());
        assertThat(captor.getValue().getPromptTokens()).isEqualTo(9);
        assertThat(captor.getValue().getCompletionTokens()).isEqualTo(15);
        assertThat(captor.getValue().getStatus()).isZero();
    }

    @Test
    @DisplayName("流式调用应按序发送 delta 并保存完整回复")
    void streamChat_shouldEmitDashScopeDeltas() {
        contentType = "text/event-stream; charset=utf-8";
        responseBody = "data:{\"request_id\":\"req-s\",\"output\":{\"choices\":[{\"finish_reason\":null,"
                + "\"message\":{\"role\":\"assistant\",\"content\":\"校\"}}]}}\n\n"
                + "data:{\"request_id\":\"req-s\",\"output\":{\"choices\":[{\"finish_reason\":\"stop\","
                + "\"message\":{\"role\":\"assistant\",\"content\":\"园\"}}]},"
                + "\"usage\":{\"input_tokens\":3,\"output_tokens\":4,\"total_tokens\":7}}\n\n"
                + "data:[DONE]\n\n";
        RecordingEmitter emitter = new RecordingEmitter();

        gateway.streamChat(UID, Constants.SCENE_CHAT, "你好", 88L, null, emitter);

        await().atMost(10, TimeUnit.SECONDS).until(() -> emitter.completeCount.get() == 1);
        assertThat(emitter.sendCount.get()).isEqualTo(3);
        assertThat(emitter.errorCount.get()).isZero();
        verify(chatMemoryService).saveMessage(88L, "user", "你好", null);
        verify(chatMemoryService).saveMessage(88L, "assistant", "校园", null);
        verify(chatMemoryService, times(2)).saveMessage(any(), anyString(), anyString(), any());
        verify(aiCallLogMapper).insert(any(AiCallLog.class));
    }

    private static class RecordingEmitter extends SseEmitter {
        private final AtomicInteger sendCount = new AtomicInteger();
        private final AtomicInteger completeCount = new AtomicInteger();
        private final AtomicInteger errorCount = new AtomicInteger();

        private RecordingEmitter() {
            super(10_000L);
        }

        @Override
        public void send(SseEventBuilder builder) {
            sendCount.incrementAndGet();
        }

        @Override
        public void complete() {
            completeCount.incrementAndGet();
        }

        @Override
        public void completeWithError(Throwable ex) {
            errorCount.incrementAndGet();
        }
    }
}