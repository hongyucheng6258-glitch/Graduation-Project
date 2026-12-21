package com.campus.platform.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * 知识库检索（RAG）配置：campus.agent.rag.*
 *
 * <p>绑定失败或构造校验失败会在启动阶段直接报错，避免运行到第一次检索时才发现配置错误。
 */
@ConfigurationProperties(prefix = "campus.agent.rag")
public record CampusAgentRagProperties(
        @DefaultValue("false") boolean enabled,
        @DefaultValue("local") String provider,
        @DefaultValue("true") boolean fallback,
        @DefaultValue("640") int chunkChars,
        @DefaultValue("http://127.0.0.1:11434") String embeddingUrl,
        @DefaultValue("bge-m3") String embeddingModel,
        @DefaultValue("http://127.0.0.1:6333") String qdrantUrl,
        @DefaultValue("campus_bge_m3_v1") String collection,
        @DefaultValue("0.40") double minScore,
        @DefaultValue("2200") int queryChars) {

    public CampusAgentRagProperties {
        if (!collection.matches("[A-Za-z0-9_-]+")) {
            throw new IllegalArgumentException("知识库集合名无效");
        }
        if (queryChars < 160 || queryChars > 3000) {
            throw new IllegalArgumentException("知识库查询长度须在 160 至 3000 字符之间");
        }
    }
}