package com.campus.platform.module.admin.converter;

import com.campus.platform.module.ai.entity.AiConfig;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("AiConfigConverter 管理端配置转换")
class AiConfigConverterTest {

    @Test
    @DisplayName("复制配置时应保留目标已有的 configValue 掩码，其余字段覆盖")
    void copyKeepingConfigValue_shouldKeepTargetConfigValue() {
        LocalDateTime update = LocalDateTime.of(2026, 3, 10, 9, 0);
        AiConfig source = new AiConfig();
        source.setId(5L);
        source.setConfigKey("api_key");
        source.setConfigValue("sk-real-secret");
        source.setDescription("大模型密钥");
        source.setUpdateTime(update);

        AiConfig target = new AiConfig();
        target.setConfigKey("api_key");
        target.setConfigValue("********");

        AiConfigConverter.INSTANCE.copyKeepingConfigValue(source, target);

        assertThat(target.getConfigKey()).isEqualTo("api_key");
        assertThat(target.getConfigValue()).isEqualTo("********");
        assertThat(target.getId()).isEqualTo(5L);
        assertThat(target.getDescription()).isEqualTo("大模型密钥");
        assertThat(target.getUpdateTime()).isEqualTo(update);
    }
}