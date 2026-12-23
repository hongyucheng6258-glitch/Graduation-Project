package com.campus.platform.module.ai.rag;

import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.ai.mapper.PdfDocumentMapper;
import com.campus.platform.module.ai.service.IPdfService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/admin/ai/agent/knowledge")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "campus.agent.rag.enabled", havingValue = "true")
public class AdminKnowledgeController {
    private final IKnowledgeService knowledge;
    private final IPdfService pdfService;
    private final PdfDocumentMapper pdfs;

    @GetMapping
    public Result<List<IKnowledgeService.PublicDocument>> list() {
        return Result.ok(knowledge.publicDocuments());
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> file(@PathVariable long id) {
        var pdf = knowledge.publicFile(id);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF)
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Disposition", ContentDisposition.inline()
                        .filename(pdf.fileName(), StandardCharsets.UTF_8).build().toString())
                .body(pdf.bytes());
    }

    @PostMapping
    public Result<IKnowledgeService.Status> publish(@RequestParam MultipartFile file) {
        long owner = -UserContext.getUid();
        var uploaded = pdfService.upload(owner, file);
        return Result.ok(knowledge.enqueuePdf(pdfs.findMetadata(uploaded.getDocId()), "PUBLIC"));
    }

    @DeleteMapping("/{id}")
    public Result<Void> withdraw(@PathVariable long id) {
        knowledge.withdraw(id);
        return Result.ok();
    }

    @PostMapping("/{id}/reindex")
    public Result<IKnowledgeService.Status> reindex(@PathVariable long id) {
        return Result.ok(knowledge.reindexPublic(id));
    }
}
