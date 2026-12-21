package com.campus.platform.module.admin.converter;

import com.campus.platform.module.ai.entity.AiConfig;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * 管理端 AI 配置转换（MapStruct 编译期生成实现）。
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface AiConfigConverter {

    AiConfigConverter INSTANCE = Mappers.getMapper(AiConfigConverter.class);

    /**
     * 将源配置的其余字段覆盖到目标配置上，但保留目标已有的 configValue（用于密钥掩码展示）。
     */
    @Mapping(target = "configValue", ignore = true)
    void copyKeepingConfigValue(AiConfig source, @MappingTarget AiConfig target);
}