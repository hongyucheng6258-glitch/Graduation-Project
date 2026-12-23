package com.campus.platform.module.ai.rag;

import com.campus.platform.common.BizException;
import com.campus.platform.config.CampusAgentRagProperties;
import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Protocol;
import okhttp3.Response;
import okhttp3.ResponseBody;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class KnowledgeFallbackTest {
    private final List<String> paths = new ArrayList<>();
    private final ObjectMapper json = new ObjectMapper();

    private KnowledgeVectorClient vectors(int localStatus, int pythonStatus) {
        var http = new OkHttpClient.Builder().addInterceptor(chain -> {
            String path = chain.request().url().encodedPath();
            paths.add(path);
            boolean py = path.contains("/py/");
            int code = path.equals("/api/embed") ? 200 : py ? pythonStatus : localStatus;
            String body = path.equals("/api/embed") ? "{\"embeddings\":[[0.5]]}" : py
                    ? "{\"result\":{\"points\":[{\"id\":\"b\",\"score\":0.91},{\"id\":\"a\",\"score\":0.7}]}}"
                    : "{\"result\":{\"points\":[{\"id\":\"a\",\"score\":0.99},{\"id\":\"c\",\"score\":0.6}]}}";
            return new Response.Builder().protocol(Protocol.HTTP_1_1).request(chain.request())
                    .code(code).message("test").body(ResponseBody.create(body, MediaType.get("application/json"))).build();
        }).build();
        var props = new CampusAgentRagProperties(true, "python", true, 400,
                "http://embed", "bge", "http://db", "local", 0.4, 400);
        return new KnowledgeVectorClient(json, http, props, "py");
    }

    @Test
    void queryUsesOneEmbeddingAndMergesDistinctPointsByBestScore() {
        var client = vectors(200, 200);
        var ids = client.search(7L, null, "资料", System.nanoTime() + Duration.ofSeconds(5).toNanos());
        assertThat(ids).containsExactly("a", "b", "c");
        assertThat(paths).containsExactly("/api/embed", "/collections/local/points/query", "/collections/py/points/query");
        client.delete(3L, "v");
        assertThat(paths).endsWith("/collections/local/points/delete", "/collections/py/points/delete");
    }

    @Test
    void pythonDownAndOnlyPythonIndexExistsStillReturnsSameEvidence() {
        var service = new KnowledgeServiceImpl();
        var python = mock(PythonRagClient.class);
        var mapper = mock(KnowledgeMapper.class);
        var evidence = new IKnowledgeService.Evidence(3L, "指南.pdf", 4, "正文", "v");
        when(python.enabled()).thenReturn(true);
        when(python.fallback()).thenReturn(true);
        long deadline = System.nanoTime() + Duration.ofSeconds(10).toNanos();
        when(python.search(eq(7L), eq(3L), eq("资料"), anyLong(), eq(false))).thenAnswer(call -> {
            assertThat((long) call.getArgument(3)).isLessThan(deadline);
            throw new IllegalStateException("timeout");
        });
        when(mapper.findVisible(3L, 7L)).thenReturn(List.of(new IKnowledgeService.Status(3, 9, "READY", null, "v", "PRIVATE", 7)));
        when(mapper.findEvidence(List.of("b", "a"), 0, 7L, 3L)).thenReturn(List.of(evidence));
        ReflectionTestUtils.setField(service, "retriever", new KnowledgeRetriever(mapper, vectors(404, 200), python, true));
        ReflectionTestUtils.setField(service, "knowledge", mapper);
        assertThat(service.search(7L, 3L, "资料", deadline)).containsExactly(evidence);
        verify(mapper).findEvidence(List.of("b", "a"), 0, 7L, 3L);
    }

    @Test
    void unavailableIndexIsNotReportedAsNoMatch() {
        var client = vectors(404, 404);
        assertThatThrownBy(() -> client.search(1L, 3L, "资料", System.nanoTime() + 5_000_000_000L))
                .isInstanceOf(BizException.class).hasMessageContaining("索引不可用");
    }
}
