package com.campus.platform.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("配置属性记录类：默认值与启动期校验")
class PropertiesDefaultsTest {

    @Test
    @DisplayName("RAG 配置保留原有默认值，非法集合名在构造时被拒绝")
    void ragPropertiesDefaultsAndValidation() {
        CampusAgentRagProperties defaults = new CampusAgentRagProperties(
                false, "local", true, 640, "http://127.0.0.1:11434", "bge-m3",
                "http://127.0.0.1:6333", "campus_bge_m3_v1", 0.40, 2200);
        assertThat(defaults.chunkChars()).isEqualTo(640);
        assertThat(defaults.collection()).isEqualTo("campus_bge_m3_v1");
        assertThat(defaults.queryChars()).isEqualTo(2200);

        assertThatThrownBy(() -> new CampusAgentRagProperties(
                false, "local", true, 640, "http://127.0.0.1:11434", "bge-m3",
                "http://127.0.0.1:6333", "bad name!", 0.40, 2200))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("知识库集合名无效");
    }

    @Test
    @DisplayName("FAQ 配置：问题长度越界被拒绝")
    void faqPropertiesValidation() {
        assertThatThrownBy(() -> new CampusFaqProperties(
                true, "http://127.0.0.1:11434", "m", "http://127.0.0.1:6333", "faq_v1", 10, 0.8, 0.03))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("FAQ 问题长度须在 40 至 2000 字符之间");
    }

    @Test
    @DisplayName("验证码配置：比例越界被拒绝，默认值与原先 @Value 一致")
    void captchaPropertiesDefaultsAndValidation() {
        PlatformCaptchaProperties defaults = new PlatformCaptchaProperties(true, 300, 0.5);
        assertThat(defaults.expireSeconds()).isEqualTo(300);
        assertThat(defaults.mathRatio()).isEqualTo(0.5);

        assertThatThrownBy(() -> new PlatformCaptchaProperties(true, 300, 1.5))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Python 检索服务配置：超时非正数被拒绝")
    void aiServicePropertiesValidation() {
        CampusAiServiceProperties ok = new CampusAiServiceProperties("http://ai-service:8000", "", 25000, 120000);
        assertThat(ok.searchTimeoutMs()).isEqualTo(25000);

        assertThatThrownBy(() -> new CampusAiServiceProperties("http://ai-service:8000", "", 0, 120000))
                .isInstanceOf(IllegalArgumentException.class);
    }
}