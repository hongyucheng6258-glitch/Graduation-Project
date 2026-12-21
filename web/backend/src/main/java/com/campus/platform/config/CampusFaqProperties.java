package com.campus.platform.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * FAQ 向量问答配置：campus.faq.*
 */
@ConfigurationProperties(prefix = "campus.faq")
public record CampusFaqProperties(
        @DefaultValue("false") boolean enabled,
        @DefaultValue("http://127.0.0.1:11434") String embeddingUrl,
        @DefaultValue("bge-small-zh-v1.5-onnx") String embeddingModel,
        @DefaultValue("http://127.0.0.1:6333") String qdrantUrl,
        @DefaultValue("campus_faq_bge_small_onnx_v1") String collection,
        @DefaultValue("400") int maxQuestionChars,
        @DefaultValue("0.80") double minScore,
        @DefaultValue("0.03") double margin) {

    public CampusFaqProperties {
        if (!collection.matches("[A-Za-z0-9_-]+")) {
            throw new IllegalArgumentException("FAQ 向量集合名无效");
        }
        if (maxQuestionChars < 40 || maxQuestionChars > 2000) {
            throw new IllegalArgumentException("FAQ 问题长度须在 40 至 2000 字符之间");
        }
    }
}