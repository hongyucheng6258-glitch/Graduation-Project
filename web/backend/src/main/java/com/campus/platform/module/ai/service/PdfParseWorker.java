package com.campus.platform.module.ai.service;

import com.campus.platform.module.ai.mapper.PdfDocumentMapper;
import com.campus.platform.module.ai.mapper.PdfParseMapper;
import com.campus.platform.module.ai.mapper.PdfParseMapper.Job;
import com.campus.platform.utils.PdfUtils;
import jakarta.annotation.Resource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
@Slf4j
public class PdfParseWorker {
    @Resource private PdfParseMapper jobs;
    @Resource private PdfDocumentMapper documents;
    @Resource private TransactionTemplate transaction;
    @Resource(name = "pdfParseExecutor") private TaskExecutor executor;
    private final AtomicBoolean busy = new AtomicBoolean();

    @Scheduled(fixedDelay = 1000)
    void poll() {
        if (!busy.compareAndSet(false, true)) return;
        try {
            executor.execute(() -> {
                try {
                    Job job = transaction.execute(tx -> {
                        Job row = jobs.lockNext();
                        if (row == null) return null;
                        if (row.runAttempts() >= 3) {
                            writeResult(row, "FAILED", "任务超时，请重新尝试", 0, null);
                            return null;
                        }
                        jobs.claim(row.pdfId());
                        return new Job(row.pdfId(), row.attempts() + 1, row.runAttempts() + 1);
                    });
                    if (job != null) parse(job);
                } catch (RuntimeException e) {
                    log.warn("PDF 任务调度失败，等待下次调度", e);
                } finally {
                    busy.set(false);
                }
            });
        } catch (RuntimeException e) {
            busy.set(false);
            throw e;
        }
    }

    void parse(Job job) {
        PdfUtils.PdfExtractResult result;
        try {
            var doc = documents.findFile(job.pdfId());
            result = PdfUtils.extract(PdfUtils.storedBytes(doc == null ? null : doc.getFileUrl()));
        } catch (IOException | IllegalArgumentException e) {
            complete(job, "FAILED", "PDF 无法解析，请检查文件是否损坏或已加密", 0, null);
            return;
        } catch (RuntimeException e) {
            log.warn("PDF {} 第 {} 次处理失败", job.pdfId(), job.attempts(), e);
            complete(job, job.runAttempts() < 3 ? "QUEUED" : "FAILED", "解析服务暂时不可用", 0, null);
            return;
        }
        if (result.text().isBlank()) {
            complete(job, "FAILED", "没有提取到文字，请上传文本型 PDF", result.pageCount(), null);
        } else {
            complete(job, "DONE", null, result.pageCount(), result.text());
        }
    }

    // A timed-out worker must never overwrite the result of a newer attempt.
    private void complete(Job job, String state, String error, int pages, String text) {
        transaction.executeWithoutResult(tx -> writeResult(job, state, error, pages, text));
    }

    private void writeResult(Job job, String state, String error, int pages, String text) {
        if (jobs.finish(job.pdfId(), job.attempts(), state, error) == 0 || "QUEUED".equals(state)) return;
        if (jobs.save(job.pdfId(), text == null ? 2 : 1, pages, text) != 1) {
            throw new IllegalStateException("PDF 解析结果未能写入");
        }
    }
}
