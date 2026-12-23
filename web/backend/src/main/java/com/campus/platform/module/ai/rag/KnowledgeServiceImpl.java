package com.campus.platform.module.ai.rag;

import com.campus.platform.utils.PdfUtils;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.Resource;
import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.ai.entity.PdfDocument;
import com.campus.platform.module.ai.mapper.PdfDocumentMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import com.campus.platform.config.CampusAgentRagProperties;
import org.springframework.core.task.TaskExecutor;
import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import com.campus.platform.module.ai.mapper.KnowledgeMapper.ChunkRow;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
@Slf4j
@ConditionalOnProperty(name = "campus.agent.rag.enabled", havingValue = "true")
public class KnowledgeServiceImpl implements IKnowledgeService {
    private static final int BATCH_SIZE = 16;
    @Resource
    private KnowledgeMapper knowledge;
    @Resource
    private KnowledgeRetriever retriever;
    @Resource
    private TransactionTemplate transaction;
    @Resource
    private PdfDocumentMapper pdfs;
    @Resource
    private KnowledgeVectorClient vectors;
    @Resource
    private PythonRagClient python;
    @Resource
    private CampusAgentRagProperties ragProperties;
    @Resource(name = "knowledgeIndexExecutor")
    private TaskExecutor worker;
    private PdfChunker chunker;
    private final AtomicBoolean working = new AtomicBoolean();

    @PostConstruct
    void initChunker() {
        this.chunker = new PdfChunker(ragProperties.chunkChars());
    }


    @Override
    public Status enqueue(Long userId, long pdfId, boolean rebuild) {
        PdfDocument pdf = pdfs.findMetadata(pdfId);
        if (userId == null || pdf == null || !userId.equals(pdf.getUserId())) {
            throw new BizException(ResultCode.NOT_FOUND, "未找到该 PDF");
        }
        if (!Objects.equals(pdf.getStatus(), 1)) {
            throw new BizException(ResultCode.BAD_REQUEST, "PDF 尚未成功提取文字");
        }
        return enqueuePdf(pdf, "PRIVATE", rebuild);
    }

    public Status enqueuePdf(PdfDocument pdf, String scope) {
        return enqueuePdf(pdf, scope, false);
    }

    private Status enqueuePdf(PdfDocument pdf, String scope, boolean rebuild) {
        return transaction.execute(tx -> {
            knowledge.insertDocument(pdf.getId(), pdf.getUserId(), scope);
            Status current = knowledge.lockByPdf(pdf.getId()).get(0);
            if (!scope.equals(current.scope()) || List.of("DELETED", "PURGED").contains(current.state())) {
                throw new BizException(ResultCode.NOT_FOUND, "该文档不可索引");
            }
            if ("INDEXING".equals(current.state()) || ("READY".equals(current.state()) && !rebuild)) {
                return current;
            }
            if ("QUEUED".equals(current.state()) && Boolean.TRUE.equals(knowledge.jobExists(current.id()))) {
                return current;
            }
            knowledge.queueDocument(current.id());
            knowledge.queueJob(current.id());
            return new Status(current.id(), current.pdfId(), "QUEUED", null, current.activeVersion(), current.scope(), current.ownerId());
        });
    }

    @Override
    public Status status(long id, Long userId) {
        Status status = knowledge.findVisible(id, userId).stream().findFirst().orElse(null);
        if (status == null || userId == null) {
            throw new BizException(ResultCode.NOT_FOUND, "未找到知识库文档");
        }
        return status;
    }

    @Override
    public List<Evidence> search(Long userId, Long docId, String question) {
        return search(userId, docId, question, System.nanoTime() + Duration.ofSeconds(25).toNanos());
    }

    public List<Evidence> search(Long userId, Long docId, String question, long deadline) {
        if (userId == null) {
            throw new BizException(ResultCode.UNAUTHORIZED);
        }
        if (docId != null && status(docId, userId).activeVersion() == null) {
            throw new BizException(ResultCode.BAD_REQUEST, "文档索引尚未就绪");
        }
        return retriever.retrieve(userId, docId, question, deadline, false);
    }

    public List<Evidence> searchInternal(String question, long deadline) {
        return retriever.retrieve(0L, null, question, deadline, true);
    }

    @Override
    public void verifyVersion(Long uid, long id, String version) {
        var current = status(id, uid);
        if (version == null || !version.equals(current.activeVersion())) {
            throw new BizException(ResultCode.AI_INVOKE_FAIL, "资料在回答期间更新，请重新提问");
        }
    }

    @Override
    public FileContent file(long id, Long userId) {
        return file(status(id, userId));
    }

    public FileContent publicFile(long id) {
        var doc = knowledge.findPublic(id).stream().findFirst()
                .orElseThrow(() -> new BizException(ResultCode.NOT_FOUND, "未找到公共资料"));
        return file(doc);
    }

    public FileContent internalFile(long id, String version) {
        return file(verifyInternalVersion(id, version));
    }

    public Status verifyInternalVersion(long id, String version) {
        var doc = knowledge.findInternal(id, version).stream().findFirst()
                .orElseThrow(() -> new BizException(ResultCode.NOT_FOUND, "资料已更新或撤回，请重新查询"));
        return doc;
    }

    private FileContent file(Status doc) {
        PdfDocument pdf = pdfs.findFile(doc.pdfId());
        if (pdf == null || !Objects.equals(pdf.getUserId(), doc.ownerId())) {
            throw new BizException(ResultCode.NOT_FOUND, "未找到 PDF 文件");
        }
        return new FileContent(pdf.getFileName(), fileBytes(pdf));
    }

    @Override
    public void delete(long id, Long userId) {
        if (userId == null) {
            throw new BizException(ResultCode.UNAUTHORIZED);
        }
        remove(id, userId, "PRIVATE");
    }

    public void withdraw(long id) {
        remove(id, null, "PUBLIC");
    }

    public Status reindexPublic(long id) {
        return reindexScoped(id, "PUBLIC");
    }

    public Status reindexScoped(long id, String scope) {
        var pdfId = knowledge.findPdfId(id, scope).stream().findFirst()
                .orElseThrow(() -> new BizException(ResultCode.NOT_FOUND, "未找到资料"));
        var pdf = pdfs.findMetadata(pdfId);
        if (pdf == null) {
            throw new BizException(ResultCode.NOT_FOUND, "未找到公共资料文件");
        }
        return enqueuePdf(pdf, scope, true);
    }

    public List<PublicDocument> publicDocuments() {
        return documents("PUBLIC");
    }

    public List<PublicDocument> documents(String scope) {
        return knowledge.findDocuments(scope);
    }

    public void remove(long id, Long userId, String scope) {
        transaction.executeWithoutResult(tx -> {
            int changed = knowledge.markDeleted(id, scope, userId);
            if (changed == 0) {
                throw new BizException(ResultCode.NOT_FOUND, "未找到知识库文档");
            }
            knowledge.deleteJob(id);
        });
    }

    @Scheduled(fixedDelay = 1200)
    void poll() {
        if (working.compareAndSet(false, true)) {
            worker.execute(() -> {
                try {
                    try {
                        purgeDeleted();
                    } catch (RuntimeException e) {
                        log.warn("知识库清理等待重试: {}", e.getClass().getSimpleName());
                    }
                    Job job = claim();
                    if (job != null) {
                        index(job);
                    }
                } catch (RuntimeException e) {
                    log.warn("知识库任务调度失败: {}", e.getClass().getSimpleName());
                } finally {
                    working.set(false);
                }
            });
        }
    }

    private Job claim() {
        return transaction.execute(tx -> {
            var ids = knowledge.findAvailable();
            if (ids.isEmpty() || !lockDocument(ids.get(0))) {
                return null;
            }
            var waiting = knowledge.lockAvailableJob(ids.get(0));
            if (waiting.isEmpty()) {
                return null;
            }
            var row = waiting.get(0);
            Job job = new Job(row.documentId(), row.attempts() + 1, UUID.randomUUID().toString());
            if (job.attempt() > 3) {
                knowledge.failJob(job.id());
                knowledge.timeoutDocument(job.id());
                return null;
            }
            knowledge.startJob(job.attempt(), job.version(), job.id());
            knowledge.startDocument(job.id());
            return job;
        });
    }

    private void index(Job job) {
        try {
            Status doc = knowledge.findIndexing(job.id()).stream().findFirst().orElse(null);
            if (doc == null) {
                return;
            }
            byte[] content = fileBytes(pdfs.findFile(doc.pdfId()));
            if (python.enabled()) {
                // Python 接管解析、切片、向量化与写入；切片正文仍由本方法落库
                List<ChunkRow> rows = python.index(doc.id(), doc.ownerId(), doc.scope(), job.version(),
                        content, System.nanoTime() + Duration.ofMinutes(2).toNanos());
                knowledge.insertChunks(rows);
            } else {
                var parts = chunker.split(content);
                for (int start = 0; start < parts.size(); start += BATCH_SIZE) {
                    var batch = parts.subList(start, Math.min(parts.size(), start + BATCH_SIZE));
                    var embeddings = vectors.embed(batch.stream().map(PdfChunker.Part::text).toList());
                    List<String> ids = batch.stream().map(part -> UUID.randomUUID().toString()).toList();
                    List<ChunkRow> rows = new ArrayList<>();
                    for (int i = 0; i < batch.size(); i++) {
                        rows.add(new ChunkRow(ids.get(i), job.id(), job.version(), batch.get(i).page(), batch.get(i).text()));
                    }
                    knowledge.insertChunks(rows);
                    vectors.upsert(doc.id(), doc.ownerId(), doc.scope(), job.version(), ids, embeddings);
                }
            }
            Boolean published = transaction.execute(tx -> {
                if (!lockDocument(job.id())) {
                    return false;
                }
                int claimed = knowledge.finishJob(job.id(), job.version());
                return claimed == 1 && knowledge.publishDocument(job.version(), job.id()) == 1;
            });
            if (!Boolean.TRUE.equals(published)) {
                cleanVersion(job.id(), job.version());
            } else if (doc.activeVersion() != null) {
                cleanVersion(doc.id(), doc.activeVersion());
            }
        } catch (Exception e) {
            cleanVersion(job.id(), job.version());
            boolean retry = job.attempt() < 3 && !(e instanceof BizException b
                    && !ResultCode.AI_INVOKE_FAIL.getCode().equals(b.getCode()));
            transaction.executeWithoutResult(tx -> {
                if (!lockDocument(job.id())) {
                    return;
                }
                int changed = knowledge.retryJob(retry ? "QUEUED" : "FAILED", job.id(), job.version());
                if (changed == 1) {
                    knowledge.updateDocumentError(retry ? "QUEUED" : "FAILED", e instanceof BizException ? e.getMessage() : "PDF 索引失败", job.id());
                }
            });
            log.warn("知识库文档 {} 索引失败: {}", job.id(), e.getClass().getSimpleName());
        }
    }

    private boolean lockDocument(long id) {
        return !knowledge.lockDocument(id).isEmpty();
    }

    private void cleanVersion(long id, String version) {
        try {
            vectors.delete(id, version);
            knowledge.deleteVersion(id, version);
        } catch (RuntimeException e) {
            log.warn("知识库文档 {} 的未发布索引未能清理", id);
        }
    }

    private void purgeDeleted() {
        var ids = knowledge.findDeleted();
        if (!ids.isEmpty()) {
            long id = ids.get(0);
            vectors.delete(id, null);
            knowledge.deleteChunks(id);
            knowledge.markPurged(id);
        }
    }

    private byte[] fileBytes(PdfDocument pdf) {
        try {
            return PdfUtils.storedBytes(pdf == null ? null : pdf.getFileUrl());
        } catch (IllegalArgumentException e) {
            throw new BizException(ResultCode.BAD_REQUEST, "请重新上传 PDF 后再建立索引");
        }
    }

    private record Job(long id, int attempt, String version) {}
}
