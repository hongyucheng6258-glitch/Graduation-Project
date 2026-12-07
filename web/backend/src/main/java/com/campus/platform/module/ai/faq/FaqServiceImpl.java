package com.campus.platform.module.ai.faq;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.ai.entity.Faq;
import com.campus.platform.module.ai.mapper.FaqMapper;
import jakarta.annotation.PreDestroy;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * FAQ 实现：保存即入队，后台串行写入 Qdrant；提问时先向量召回，再回 MySQL 校验后直出答案。
 */
@Service
@Slf4j
@ConditionalOnProperty(name = "campus.faq.enabled", havingValue = "true")
public class FaqServiceImpl implements IFaqService {
    private static final int MAX_SIMILAR = 10;
    private static final int MAX_QUESTION_CHARS = 200;
    private static final int MAX_ANSWER_CHARS = 4000;

    @Resource
    private FaqMapper faqs;
    @Resource
    private FaqVectorClient vectors;
    @Resource
    private TransactionTemplate transaction;
    @Value("${campus.faq.min-score:0.85}")
    private double minScore;
    @Value("${campus.faq.margin:0.03}")
    private double margin;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean working = new AtomicBoolean();

    @Override
    public IFaqService.Page list(String keyword, String state, int page, int size) {
        int current = Math.max(1, page);
        int pageSize = Math.min(100, Math.max(1, size));
        var wrapper = new LambdaQueryWrapper<Faq>();
        String word = keyword == null ? "" : keyword.strip();
        if (!word.isEmpty()) {
            wrapper.and(query -> query.like(Faq::getQuestion, word)
                    .or().like(Faq::getSimilarQuestions, word)
                    .or().like(Faq::getAnswer, word)
                    .or().like(Faq::getCategory, word));
        }
        String indexState = state == null ? "" : state.strip();
        if (!indexState.isEmpty()) {
            wrapper.eq(Faq::getIndexState, indexState);
        }
        wrapper.orderByDesc(Faq::getId);
        var result = faqs.selectPage(new com.baomidou.mybatisplus.extension.plugins.pagination.Page<Faq>(current, pageSize), wrapper);
        List<Item> items = result.getRecords().stream().map(FaqServiceImpl::toItem).toList();
        return new IFaqService.Page(result.getTotal(), current, pageSize, items);
    }

    @Override
    public long create(Long adminId, Input input) {
        Faq faq = new Faq();
        apply(faq, input, true);
        faq.setEnabled(input.enabled() == null || input.enabled() ? 1 : 0);
        faq.setIndexState("PENDING");
        faq.setIndexAttempts(0);
        faq.setHitCount(0);
        faq.setCreatedBy(adminId);
        faqs.insert(faq);
        return faq.getId();
    }

    @Override
    public void update(long id, Input input) {
        Faq faq = require(id);
        String before = statement(faq);
        apply(faq, input, false);
        if (input.enabled() != null) {
            faq.setEnabled(input.enabled() ? 1 : 0);
        }
        if (!before.equals(statement(faq))) {
            faq.setIndexState("PENDING");
            faq.setIndexError(null);
            faq.setIndexAttempts(0);
        } else if (Integer.valueOf(1).equals(faq.getEnabled()) && !"READY".equals(faq.getIndexState())) {
            faq.setIndexState("PENDING");
            faq.setIndexError(null);
        }
        faqs.updateById(faq);
    }

    @Override
    public void remove(long id) {
        Faq faq = require(id);
        faqs.deleteById(faq.getId());
        try {
            vectors.delete(faq.getId());
        } catch (RuntimeException e) {
            log.warn("FAQ {} 向量清理失败: {}", id, e.getMessage());
        }
    }

    @Override
    public void setEnabled(long id, boolean enabled) {
        Faq faq = require(id);
        faq.setEnabled(enabled ? 1 : 0);
        if (enabled && !"READY".equals(faq.getIndexState())) {
            faq.setIndexState("PENDING");
            faq.setIndexError(null);
            faq.setIndexAttempts(0);
        }
        faqs.updateById(faq);
    }

    @Override
    public void reindex(long id) {
        require(id);
        faqs.markPending(id);
    }

    @Override
    public int reindexAll() {
        return faqs.markAllPending();
    }

    @Override
    public Optional<Match> match(String question) {
        if (question == null || question.strip().length() < 2) {
            return Optional.empty();
        }
        List<FaqVectorClient.Hit> hits;
        try {
            hits = vectors.search(question);
        } catch (RuntimeException e) {
            log.warn("FAQ 召回失败，降级走 Agent: {}", e.getMessage());
            return Optional.empty();
        }
        if (hits.isEmpty()) {
            return Optional.empty();
        }
        Map<Long, Double> best = new LinkedHashMap<>();
        Map<Long, String> versions = new LinkedHashMap<>();
        for (var hit : hits) {
            best.merge(hit.faqId(), hit.score(), Math::max);
            versions.putIfAbsent(hit.faqId(), hit.version());
        }
        Map<Long, Faq> rows = new LinkedHashMap<>();
        faqs.selectBatchIds(best.keySet()).forEach(faq -> rows.put(faq.getId(), faq));
        var candidates = best.entrySet().stream()
                .filter(entry -> usable(rows.get(entry.getKey()), versions.get(entry.getKey())))
                .sorted(Map.Entry.<Long, Double>comparingByValue().reversed())
                .toList();
        if (candidates.isEmpty()) {
            return Optional.empty();
        }
        var top = candidates.get(0);
        if (top.getValue() < minScore) {
            return Optional.empty();
        }
        if (candidates.size() > 1 && top.getValue() - candidates.get(1).getValue() < margin) {
            return Optional.empty();
        }
        Faq faq = rows.get(top.getKey());
        return Optional.of(new Match(faq.getId(), faq.getQuestion(), faq.getAnswer(), top.getValue()));
    }

    @Override
    public void recordHit(long faqId) {
        try {
            faqs.incrementHit(faqId);
        } catch (RuntimeException e) {
            log.warn("FAQ {} 命中统计写入失败", faqId);
        }
    }

    private boolean usable(Faq faq, String version) {
        if (faq == null || !Integer.valueOf(1).equals(faq.getEnabled()) || !"READY".equals(faq.getIndexState())) {
            return false;
        }
        return version == null || version.equals(faq.getVectorVersion());
    }

    private Faq require(long id) {
        Faq faq = faqs.selectById(id);
        if (faq == null) {
            throw new BizException(ResultCode.NOT_FOUND, "未找到该 FAQ");
        }
        return faq;
    }

    private void apply(Faq faq, Input input, boolean creating) {
        if (input == null) {
            throw new BizException(ResultCode.BAD_REQUEST, "FAQ 内容不能为空");
        }
        String question = trim(input.question());
        if (question.isEmpty()) {
            throw new BizException(ResultCode.BAD_REQUEST, "请填写标准问题");
        }
        if (question.length() > MAX_QUESTION_CHARS) {
            throw new BizException(ResultCode.BAD_REQUEST, "标准问题不能超过 200 字");
        }
        String answer = trim(input.answer());
        if (answer.isEmpty()) {
            throw new BizException(ResultCode.BAD_REQUEST, "请填写标准答案");
        }
        if (answer.length() > MAX_ANSWER_CHARS) {
            throw new BizException(ResultCode.BAD_REQUEST, "标准答案不能超过 4000 字");
        }
        List<String> similar = normalizeSimilar(input.similarQuestions());
        faq.setQuestion(question);
        faq.setAnswer(answer);
        faq.setSimilarQuestions(similar.isEmpty() ? null : String.join("\n", similar));
        String category = trim(input.category());
        faq.setCategory(category.isEmpty() ? "通用" : (category.length() > 32 ? category.substring(0, 32) : category));
        if (creating && faq.getEnabled() == null) {
            faq.setEnabled(1);
        }
    }

    private List<String> normalizeSimilar(List<String> input) {
        if (input == null) {
            return List.of();
        }
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        for (String item : input) {
            String value = trim(item);
            if (value.isEmpty() || value.length() > MAX_QUESTION_CHARS) {
                continue;
            }
            unique.add(value);
            if (unique.size() == MAX_SIMILAR) {
                break;
            }
        }
        return List.copyOf(unique);
    }

    private String statement(Faq faq) {
        return faq.getQuestion() + "\u0000" + Objects.toString(faq.getSimilarQuestions(), "")
                + "\u0000" + faq.getAnswer();
    }

    private String trim(String value) {
        return value == null ? "" : value.strip();
    }

    static Item toItem(Faq faq) {
        return new Item(faq.getId(), faq.getQuestion(), splitSimilar(faq.getSimilarQuestions()), faq.getAnswer(),
                faq.getCategory(), Integer.valueOf(1).equals(faq.getEnabled()), faq.getIndexState(),
                faq.getIndexError(), faq.getHitCount() == null ? 0 : faq.getHitCount(),
                faq.getLastHitAt(), faq.getUpdatedAt());
    }

    static List<String> splitSimilar(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }
        List<String> result = new ArrayList<>();
        for (String line : value.split("\\R")) {
            String item = line.strip();
            if (!item.isEmpty()) {
                result.add(item);
            }
        }
        return List.copyOf(result);
    }

    // ==================== 索引任务 ====================

    @Scheduled(fixedDelay = 2000)
    void poll() {
        if (!working.compareAndSet(false, true)) {
            return;
        }
        worker.execute(() -> {
            try {
                Long id = claim();
                if (id != null) {
                    index(id);
                }
            } catch (RuntimeException e) {
                log.warn("FAQ 索引调度失败: {}", e.getClass().getSimpleName());
            } finally {
                working.set(false);
            }
        });
    }

    private Long claim() {
        return transaction.execute(tx -> {
            var ids = faqs.lockPending();
            if (ids.isEmpty()) {
                return null;
            }
            long id = ids.get(0);
            faqs.markIndexing(id);
            return id;
        });
    }

    private void index(long id) {
        Faq faq = faqs.selectById(id);
        if (faq == null) {
            return;
        }
        if (!Integer.valueOf(1).equals(faq.getEnabled())) {
            faqs.markPending(id);
            return;
        }
        try {
            List<String> questions = questions(faq);
            var vectorsData = vectors.embed(questions);
            String version = UUID.randomUUID().toString();
            vectors.replace(faq.getId(), version, questions, vectorsData);
            faqs.markReady(id, version);
            log.info("FAQ {} 索引完成，共 {} 个问法", id, questions.size());
        } catch (RuntimeException e) {
            String message = e instanceof BizException ? e.getMessage() : "FAQ 索引失败";
            faqs.markFailed(id, message.length() > 200 ? message.substring(0, 200) : message);
            log.warn("FAQ {} 索引失败: {}", id, message);
        }
    }

    private List<String> questions(Faq faq) {
        LinkedHashSet<String> questions = new LinkedHashSet<>();
        questions.add(vectors.truncate(faq.getQuestion()));
        for (String similar : splitSimilar(faq.getSimilarQuestions())) {
            questions.add(vectors.truncate(similar));
            if (questions.size() >= MAX_SIMILAR + 1) {
                break;
            }
        }
        return List.copyOf(questions);
    }

    @PreDestroy
    void stopWorker() {
        worker.shutdownNow();
    }
}
