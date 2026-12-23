package com.campus.platform.module.ai.rag;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import com.campus.platform.module.ai.rag.IKnowledgeService.Evidence;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

@Component
@Slf4j
@ConditionalOnProperty(name = "campus.agent.rag.enabled", havingValue = "true")
class KnowledgeRetriever {
    private final KnowledgeMapper knowledge;
    private final KnowledgeVectorClient vectors;
    private final PythonRagClient python;
    private final boolean hybrid;

    KnowledgeRetriever(KnowledgeMapper knowledge, KnowledgeVectorClient vectors, PythonRagClient python,
                       @Value("${campus.agent.rag.hybrid:true}") boolean hybrid) {
        this.knowledge = knowledge;
        this.vectors = vectors;
        this.python = python;
        this.hybrid = hybrid;
    }

    List<Evidence> retrieve(Long userId, Long docId, String question, long deadline, boolean internal) {
        checkTime(deadline);
        int scope = internal ? 1 : 0;
        List<String> keywords = List.of();
        if (hybrid && deadline - System.nanoTime() > Duration.ofSeconds(1).toNanos()) {
            String query = keywordQuery(question);
            if (query.length() >= 2) {
                try {
                    keywords = knowledge.keywordIds(query, scope, userId, docId);
                } catch (DataAccessException e) {
                    log.warn("全文检索不可用，使用向量检索: {}", e.getClass().getSimpleName());
                }
            }
        }
        checkTime(deadline);
        List<String> semantic;
        try {
            long budget = keywords.isEmpty() ? deadline : deadline - Duration.ofMillis(150).toNanos();
            semantic = vectorIds(userId, docId, question, budget, internal);
        } catch (BizException e) {
            if (keywords.isEmpty() || !python.fallback() || !ResultCode.AI_INVOKE_FAIL.getCode().equals(e.getCode())) throw e;
            log.warn("向量服务不可用，使用全文检索");
            semantic = List.of();
        }
        checkTime(deadline);
        var ids = merge(semantic, keywords);
        if (ids.isEmpty()) return List.of();
        var evidence = knowledge.findEvidence(ids, scope, userId, docId);
        checkTime(deadline);
        return evidence.stream().distinct().limit(5).toList();
    }

    private void checkTime(long deadline) {
        if (System.nanoTime() >= deadline) throw new BizException(ResultCode.AI_INVOKE_FAIL, "知识库查询已超时");
    }

    static String keywordQuery(String question) {
        int end = question.offsetByCodePoints(0, Math.min(128, question.codePointCount(0, question.length())));
        return question.substring(0, end).replaceAll("请问|如何|什么|怎么|哪里|可以|需要|哪些|[^\\p{L}\\p{N}]+", " ").strip();
    }

    // Reciprocal rank fusion keeps cosine and MySQL relevance scores on separate scales.
    static List<String> merge(List<String> semantic, List<String> keywords) {
        Map<String, Double> scores = new LinkedHashMap<>();
        for (var ranking : List.of(semantic, keywords)) {
            int rank = 0;
            for (var id : new LinkedHashSet<>(ranking)) scores.merge(id, 1.0 / (60 + ++rank), Double::sum);
        }
        return scores.entrySet().stream().sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .map(Map.Entry::getKey).limit(30).toList();
    }

    private List<String> vectorIds(Long userId, Long docId, String question, long deadline, boolean internal) {
        if (!python.enabled()) {
            return internal ? vectors.search(userId, docId, question, deadline, true)
                    : vectors.search(userId, docId, question, deadline);
        }
        try {
            long now = System.nanoTime();
            // Leave a real time budget for a second embedding + Qdrant query on timeout.
            long pythonDeadline = python.fallback() ? now + (deadline - now) / 2 : deadline;
            return python.search(userId, docId, question, pythonDeadline, internal);
        } catch (RuntimeException e) {
            if (!python.fallback()) {
                throw e;
            }
            log.warn("AI 检索服务不可用，回退本地检索: {}", e.getMessage());
            return internal ? vectors.search(userId, docId, question, deadline, true)
                    : vectors.search(userId, docId, question, deadline);
        }
    }
}
