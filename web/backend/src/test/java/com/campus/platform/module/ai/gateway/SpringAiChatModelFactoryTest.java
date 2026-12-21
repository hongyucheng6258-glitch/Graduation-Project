package com.campus.platform.module.ai.gateway;

import com.alibaba.cloud.ai.dashscope.chat.DashScopeChatModel;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.retry.NonTransientAiException;
import org.springframework.ai.retry.TransientAiException;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Spring AI 对话模型工厂测试：协议识别、地址归一化、实例缓存、重试模板，以及 DashScope 原生协议的真实 HTTP 往返。
 */
@DisplayName("Spring AI 对话模型工厂")
class SpringAiChatModelFactoryTest {

    private final SpringAiChatModelFactory factory = new SpringAiChatModelFactory();
    private HttpServer server;

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    @DisplayName("provider 为空或 auto 时应按 baseUrl 自动识别协议")
    void resolveProvider_shouldAutoDetectByBaseUrl() {
        assertThat(SpringAiChatModelFactory.resolveProvider(null, "https://api.deepseek.com"))
                .isEqualTo(SpringAiChatModelFactory.Provider.OPENAI);
        assertThat(SpringAiChatModelFactory.resolveProvider("auto", "https://api.openai.com/v1"))
                .isEqualTo(SpringAiChatModelFactory.Provider.OPENAI);
        assertThat(SpringAiChatModelFactory.resolveProvider(null, "https://dashscope.aliyuncs.com/compatible-mode/v1"))
                .isEqualTo(SpringAiChatModelFactory.Provider.OPENAI);
        assertThat(SpringAiChatModelFactory.resolveProvider(null, "https://dashscope.aliyuncs.com"))
                .isEqualTo(SpringAiChatModelFactory.Provider.DASHSCOPE);
        assertThat(SpringAiChatModelFactory.resolveProvider("auto", "https://dashscope.aliyuncs.com/api/v1"))
                .isEqualTo(SpringAiChatModelFactory.Provider.DASHSCOPE);
    }

    @Test
    @DisplayName("显式 provider 配置应优先于 baseUrl 自动识别")
    void resolveProvider_explicitConfigOverridesAutoDetection() {
        assertThat(SpringAiChatModelFactory.resolveProvider("dashscope", "https://api.deepseek.com"))
                .isEqualTo(SpringAiChatModelFactory.Provider.DASHSCOPE);
        assertThat(SpringAiChatModelFactory.resolveProvider(" OpenAI ", "https://dashscope.aliyuncs.com"))
                .isEqualTo(SpringAiChatModelFactory.Provider.OPENAI);
        // 未知取值退回自动识别
        assertThat(SpringAiChatModelFactory.resolveProvider("unknown", "https://api.deepseek.com"))
                .isEqualTo(SpringAiChatModelFactory.Provider.OPENAI);
    }

    @Test
    @DisplayName("baseUrl 应归一化：OpenAI 去掉 /v1 与 /chat/completions，DashScope 去掉 /api/v1")
    void normalizeBaseUrl_shouldStripSuffixes() {
        assertThat(SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.OPENAI, "https://api.deepseek.com/"))
                .isEqualTo("https://api.deepseek.com");
        assertThat(SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.OPENAI, "https://api.deepseek.com/v1/"))
                .isEqualTo("https://api.deepseek.com");
        assertThat(SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.OPENAI, "https://api.deepseek.com/v1/chat/completions"))
                .isEqualTo("https://api.deepseek.com");
        assertThat(SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.OPENAI, "https://dashscope.aliyuncs.com/compatible-mode/v1"))
                .isEqualTo("https://dashscope.aliyuncs.com/compatible-mode");
        assertThat(SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.DASHSCOPE, "https://dashscope.aliyuncs.com/api/v1/"))
                .isEqualTo("https://dashscope.aliyuncs.com");
        assertThatThrownBy(() -> SpringAiChatModelFactory.normalizeBaseUrl(
                SpringAiChatModelFactory.Provider.OPENAI, "   "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("配置不变时复用同一模型实例，配置变化后自动重建")
    void resolve_shouldCacheUntilConfigChanges() {
        AiConfigHolder holder = mockHolder("http://127.0.0.1:1", "sk-test", "deepseek-chat", "auto");
        ChatModel first = factory.resolve(holder);
        ChatModel second = factory.resolve(holder);
        assertThat(first).isInstanceOf(OpenAiChatModel.class).isSameAs(second);

        when(holder.getModel()).thenReturn("deepseek-reasoner");
        ChatModel changed = factory.resolve(holder);
        assertThat(changed).isInstanceOf(OpenAiChatModel.class).isNotSameAs(first);

        when(holder.get("provider")).thenReturn("dashscope");
        ChatModel dashScope = factory.resolve(holder);
        assertThat(dashScope).isInstanceOf(DashScopeChatModel.class);
    }

    @Test
    @DisplayName("重试模板应仅对可恢复异常重试 retryTimes 次")
    void retryTemplate_shouldRetryTransientErrorsOnly() {
        AtomicInteger attempts = new AtomicInteger();
        assertThatThrownBy(() -> SpringAiChatModelFactory.retryTemplate(2).execute(context -> {
            attempts.incrementAndGet();
            throw new TransientAiException("HTTP 500");
        })).isInstanceOf(TransientAiException.class);
        assertThat(attempts.get()).isEqualTo(3);

        AtomicInteger nonTransientAttempts = new AtomicInteger();
        assertThatThrownBy(() -> SpringAiChatModelFactory.retryTemplate(2).execute(context -> {
            nonTransientAttempts.incrementAndGet();
            throw new NonTransientAiException("HTTP 401");
        })).isInstanceOf(NonTransientAiException.class);
        assertThat(nonTransientAttempts.get()).isEqualTo(1);
    }

    @Test
    @DisplayName("DashScope 原生协议应真实调用 /api/v1/services/aigc/text-generation/generation 并解析回复与 token")
    void resolve_dashScopeNative_shouldCallNativeEndpoint() throws Exception {
        AtomicReference<String> capturedPath = new AtomicReference<>();
        AtomicReference<String> capturedBody = new AtomicReference<>();
        String responseJson = "{\"request_id\":\"req-1\",\"output\":{\"choices\":[{\"finish_reason\":\"stop\","
                + "\"message\":{\"role\":\"assistant\",\"content\":\"千问答案\"}}]},"
                + "\"usage\":{\"input_tokens\":13,\"output_tokens\":17,\"total_tokens\":30}}";
        startServer("/api/v1/services/aigc/text-generation/generation", 200,
                "application/json; charset=utf-8", responseJson, capturedPath, capturedBody);

        AiConfigHolder holder = mockHolder("http://127.0.0.1:" + server.getAddress().getPort() + "/api/v1",
                "sk-dashscope", "qwen-plus", "dashscope");
        ChatModel model = factory.resolve(holder);

        ChatResponse response = model.call(new Prompt(List.of(new UserMessage("你好"))));

        assertThat(capturedPath.get()).isEqualTo("/api/v1/services/aigc/text-generation/generation");
        assertThat(capturedBody.get()).contains("\"model\":\"qwen-plus\"", "\"role\":\"user\"", "你好");
        assertThat(response.getResult().getOutput().getText()).isEqualTo("千问答案");
        assertThat(response.getMetadata().getUsage().getPromptTokens()).isEqualTo(13L);
        assertThat(response.getMetadata().getUsage().getGenerationTokens()).isEqualTo(17L);
    }

    @Test
    @DisplayName("DashScope 原生协议应支持流式输出")
    void dashScopeNative_shouldStreamContent() throws Exception {
        String sse = "data:{\"request_id\":\"req-s\",\"output\":{\"choices\":[{\"finish_reason\":null,"
                + "\"message\":{\"role\":\"assistant\",\"content\":\"校\"}}]}}\n\n"
                + "data:{\"request_id\":\"req-s\",\"output\":{\"choices\":[{\"finish_reason\":\"stop\","
                + "\"message\":{\"role\":\"assistant\",\"content\":\"园\"}}]},"
                + "\"usage\":{\"input_tokens\":1,\"output_tokens\":2,\"total_tokens\":3}}\n\n"
                + "data:[DONE]\n\n";
        startServer("/api/v1/services/aigc/text-generation/generation", 200,
                "text/event-stream; charset=utf-8", sse, new AtomicReference<>(), new AtomicReference<>());

        AiConfigHolder holder = mockHolder("http://127.0.0.1:" + server.getAddress().getPort(),
                "sk-dashscope", "qwen-plus", "dashscope");
        ChatModel model = factory.resolve(holder);

        List<String> chunks = model.stream(new Prompt(List.of(new UserMessage("你好"))))
                .map(response -> response.getResult() == null || response.getResult().getOutput() == null
                        ? "" : response.getResult().getOutput().getText())
                .filter(text -> text != null && !text.isEmpty())
                .collectList()
                .block();

        assertThat(chunks).containsExactly("校", "园");
    }

    private AiConfigHolder mockHolder(String baseUrl, String apiKey, String model, String provider) {
        AiConfigHolder holder = mock(AiConfigHolder.class);
        when(holder.getBaseUrl()).thenReturn(baseUrl);
        when(holder.getApiKey()).thenReturn(apiKey);
        when(holder.getModel()).thenReturn(model);
        when(holder.getTemperature()).thenReturn(0.7);
        when(holder.getMaxTokens()).thenReturn(2048);
        when(holder.getTimeoutMs()).thenReturn(5_000);
        when(holder.getRetryTimes()).thenReturn(0);
        when(holder.get("provider")).thenReturn(provider);
        return holder;
    }

    private void startServer(String path, int status, String contentType, String body,
                             AtomicReference<String> capturedPath, AtomicReference<String> capturedBody) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(path, exchange -> {
            capturedPath.set(exchange.getRequestURI().getPath());
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", contentType);
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
                output.flush();
            }
        });
        server.start();
    }
}