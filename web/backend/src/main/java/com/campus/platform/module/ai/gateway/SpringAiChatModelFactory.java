package com.campus.platform.module.ai.gateway;

import com.alibaba.cloud.ai.dashscope.api.DashScopeApi;
import com.alibaba.cloud.ai.dashscope.chat.DashScopeChatModel;
import com.alibaba.cloud.ai.dashscope.chat.DashScopeChatOptions;
import io.netty.channel.ChannelOption;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.api.OpenAiApi;
import org.springframework.ai.retry.RetryUtils;
import org.springframework.ai.retry.TransientAiException;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.retry.support.RetryTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;

import java.time.Duration;
import java.util.Locale;

/**
 * 基于 Spring AI / Spring AI Alibaba 的对话模型工厂。
 *
 * <p>统一把 {@link AiConfigHolder} 中的可变配置（base_url / api_key / model_name / temperature /
 * max_tokens / timeout_ms / retry_times / provider）翻译成 Spring AI 的 {@link ChatModel}：
 * <ul>
 *   <li>OpenAI 兼容协议（DeepSeek、通义千问 compatible-mode 等）→ {@link OpenAiChatModel}</li>
 *   <li>DashScope 原生协议（base_url 指向 dashscope.aliyuncs.com 且非 compatible-mode）→ {@link DashScopeChatModel}</li>
 * </ul>
 * 模型实例按配置内容缓存，管理端修改配置后下一次调用自动重建，无需重启。
 * 同步调用使用 RestClient（readTimeout = timeout_ms），流式调用使用 Reactor Netty（responseTimeout = timeout_ms * 2，
 * 与 SseEmitter 超时保持一致），失败重试由 Spring Retry 的 {@link RetryTemplate} 完成（共 retry_times + 1 次尝试）。
 */
@Slf4j
@Component
public class SpringAiChatModelFactory {

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(30);
    private static final int DEFAULT_TIMEOUT_MS = 60_000;
    private static final String PROVIDER_OPENAI = "openai";
    private static final String PROVIDER_DASHSCOPE = "dashscope";
    private static final String PROVIDER_AUTO = "auto";

    /** 支持的模型服务协议类型 */
    public enum Provider {
        OPENAI, DASHSCOPE
    }

    /** 影响模型实例行为的全部配置；任意字段变化都会触发模型重建 */
    private record ModelSpec(Provider provider, String baseUrl, String apiKey, String model,
                             double temperature, int maxTokens, int timeoutMs, int retryTimes) {
    }

    private record CachedModel(ModelSpec spec, ChatModel model) {
    }

    private volatile CachedModel cached;

    /**
     * 根据当前 AI 配置解析出可用的 {@link ChatModel}，配置未变化时复用缓存实例。
     */
    public ChatModel resolve(AiConfigHolder configHolder) {
        String rawBaseUrl = configHolder.getBaseUrl();
        String configuredProvider = configHolder.get("provider");
        Provider provider = resolveProvider(configuredProvider, rawBaseUrl);
        int timeoutMs = configHolder.getTimeoutMs() > 0 ? configHolder.getTimeoutMs() : DEFAULT_TIMEOUT_MS;
        int retryTimes = Math.max(0, configHolder.getRetryTimes());
        ModelSpec spec = new ModelSpec(provider, normalizeBaseUrl(provider, rawBaseUrl),
                configHolder.getApiKey(), configHolder.getModel(),
                configHolder.getTemperature(), configHolder.getMaxTokens(), timeoutMs, retryTimes);

        CachedModel current = cached;
        if (current != null && current.spec().equals(spec)) {
            return current.model();
        }
        synchronized (this) {
            current = cached;
            if (current != null && current.spec().equals(spec)) {
                return current.model();
            }
            ChatModel model = create(spec);
            cached = new CachedModel(spec, model);
            log.info("已创建 Spring AI 对话模型: provider={}, baseUrl={}, model={}, timeoutMs={}, retryTimes={}",
                    provider, spec.baseUrl(), spec.model(), timeoutMs, retryTimes);
            return model;
        }
    }

    /**
     * 根据 provider 配置或 baseUrl 自动识别协议类型。
     *
     * @param configured 显式配置：openai / dashscope；为空或 auto 时按 baseUrl 判断
     * @param baseUrl    模型服务地址
     */
    static Provider resolveProvider(String configured, String baseUrl) {
        if (configured != null && !configured.isBlank()) {
            String normalized = configured.trim().toLowerCase(Locale.ROOT);
            if (PROVIDER_DASHSCOPE.equals(normalized)) {
                return Provider.DASHSCOPE;
            }
            if (PROVIDER_OPENAI.equals(normalized)) {
                return Provider.OPENAI;
            }
            if (!PROVIDER_AUTO.equals(normalized)) {
                log.warn("未知的 AI provider 配置: {}，将按 baseUrl 自动识别", configured);
            }
        }
        return isDashScopeNative(baseUrl) ? Provider.DASHSCOPE : Provider.OPENAI;
    }

    /** DashScope 原生地址（非 compatible-mode 兼容层）走 DashScope 协议 */
    static boolean isDashScopeNative(String baseUrl) {
        if (baseUrl == null) {
            return false;
        }
        String lower = baseUrl.trim().toLowerCase(Locale.ROOT);
        return lower.contains("dashscope") && lower.contains("aliyuncs.com")
                && !lower.contains("compatible-mode");
    }

    /**
     * 归一化 baseUrl：OpenAI 兼容协议要求 baseUrl 不含 /chat/completions 与末尾 /v1（框架会自动拼接），
     * DashScope 原生协议要求 baseUrl 不含 /api/v1 路径。
     */
    static String normalizeBaseUrl(Provider provider, String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            throw new IllegalArgumentException("AI 服务地址(base_url)未配置");
        }
        String url = stripTrailingSlashes(baseUrl.trim());
        if (provider == Provider.DASHSCOPE) {
            if (url.endsWith("/api/v1")) {
                url = stripTrailingSlashes(url.substring(0, url.length() - "/api/v1".length()));
            }
            if (url.isBlank()) {
                throw new IllegalArgumentException("AI 服务地址(base_url)无效: " + baseUrl);
            }
            return url;
        }
        if (url.endsWith("/chat/completions")) {
            url = stripTrailingSlashes(url.substring(0, url.length() - "/chat/completions".length()));
        }
        if (url.endsWith("/v1")) {
            url = stripTrailingSlashes(url.substring(0, url.length() - "/v1".length()));
        }
        if (url.isBlank()) {
            throw new IllegalArgumentException("AI 服务地址(base_url)无效: " + baseUrl);
        }
        return url;
    }

    private static String stripTrailingSlashes(String url) {
        String result = url;
        while (result.endsWith("/")) {
            result = result.substring(0, result.length() - 1);
        }
        return result;
    }

    private ChatModel create(ModelSpec spec) {
        if (spec.provider() == Provider.DASHSCOPE) {
            DashScopeApi dashScopeApi = new DashScopeApi(spec.baseUrl(), spec.apiKey(),
                    restClientBuilder(spec.timeoutMs()), webClientBuilder(spec.timeoutMs()),
                    RetryUtils.DEFAULT_RESPONSE_ERROR_HANDLER);
            // DashScopeChatModel 底层选项暂不支持 maxTokens（getMaxTokens 返回 null），其余参数完整透传
            DashScopeChatOptions options = DashScopeChatOptions.builder()
                    .withModel(spec.model())
                    .withTemperature(spec.temperature())
                    .withIncrementalOutput(true)
                    .build();
            return new DashScopeChatModel(dashScopeApi, options, null, retryTemplate(spec.retryTimes()));
        }
        OpenAiApi openAiApi = new OpenAiApi(spec.baseUrl(), spec.apiKey(),
                restClientBuilder(spec.timeoutMs()), webClientBuilder(spec.timeoutMs()));
        OpenAiChatOptions options = OpenAiChatOptions.builder()
                .model(spec.model())
                .temperature(spec.temperature())
                .maxTokens(spec.maxTokens())
                .build();
        return new OpenAiChatModel(openAiApi, options, null, retryTemplate(spec.retryTimes()));
    }

    /** 同步调用的 RestClient：连接超时 30s，读取超时取配置 timeout_ms */
    private RestClient.Builder restClientBuilder(int timeoutMs) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(CONNECT_TIMEOUT);
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));
        return RestClient.builder().requestFactory(requestFactory);
    }

    /** 流式调用的 WebClient：连接超时 30s，响应超时取 timeout_ms * 2（与 SseEmitter 超时一致） */
    private WebClient.Builder webClientBuilder(int timeoutMs) {
        HttpClient httpClient = HttpClient.create()
                .option(ChannelOption.CONNECT_TIMEOUT_MILLIS, (int) CONNECT_TIMEOUT.toMillis())
                .responseTimeout(Duration.ofMillis((long) timeoutMs * 2));
        return WebClient.builder().clientConnector(new ReactorClientHttpConnector(httpClient));
    }

    /** 共 retryTimes + 1 次尝试，仅对可恢复错误重试（5xx 等 TransientAiException / 网络 I/O 异常），无退避间隔 */
    static RetryTemplate retryTemplate(int retryTimes) {
        return RetryTemplate.builder()
                .maxAttempts(Math.max(1, retryTimes + 1))
                .retryOn(TransientAiException.class)
                .retryOn(ResourceAccessException.class)
                .noBackoff()
                .build();
    }
}