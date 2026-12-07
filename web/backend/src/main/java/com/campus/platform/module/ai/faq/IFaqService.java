package com.campus.platform.module.ai.faq;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * FAQ 标准问答：管理端维护 + 向量索引 + 学生提问命中。
 */
public interface IFaqService {

    record Match(long faqId, String question, String answer, double score) {}

    record Item(long id, String question, List<String> similarQuestions, String answer, String category,
                boolean enabled, String indexState, String indexError, int hitCount,
                LocalDateTime lastHitAt, LocalDateTime updatedAt) {}

    record Page(long total, long page, long size, List<Item> items) {}

    record Input(String question, List<String> similarQuestions, String answer, String category, Boolean enabled) {}

    Page list(String keyword, String state, int page, int size);

    long create(Long adminId, Input input);

    void update(long id, Input input);

    void remove(long id);

    void setEnabled(long id, boolean enabled);

    void reindex(long id);

    int reindexAll();

    /** 命中则返回标准答案；低于阈值或有更接近的另一条时返回空，交给原 Agent 流程。 */
    Optional<Match> match(String question);

    void recordHit(long faqId);
}
