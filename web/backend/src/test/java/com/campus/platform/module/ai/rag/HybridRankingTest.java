package com.campus.platform.module.ai.rag;

import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class HybridRankingTest {
    @Test
    void agreementBoostsResultsWithoutDoubleCountingDuplicates() {
        assertThat(KnowledgeRetriever.merge(List.of("a","a","b","c"), List.of("d","b","c")))
                .containsExactly("b", "c", "a", "d");
        assertThat(KnowledgeRetriever.merge(List.of("a","b"), List.of())).containsExactly("a", "b");
    }

    @Test
    void fullTextFailureKeepsVectorOrderAndChecksScope() {
        var mapper = mock(KnowledgeMapper.class);
        var vectors = mock(KnowledgeVectorClient.class);
        var python = mock(PythonRagClient.class);
        var search = new KnowledgeRetriever(mapper, vectors, python, true);
        long deadline = System.nanoTime() + 5_000_000_000L;
        when(mapper.keywordIds("索书号", 0, 8L, 2L)).thenThrow(new DataAccessResourceFailureException("test"));
        when(vectors.search(8L, 2L, "请问索书号？", deadline)).thenReturn(List.of("b", "a"));
        search.retrieve(8L, 2L, "请问索书号？", deadline, false);
        verify(mapper).keywordIds("索书号", 0, 8L, 2L);
        verify(mapper).findEvidence(List.of("b","a"), 0, 8L, 2L);
    }

    @Test
    void disabledFeatureDoesNotReadFullTextIndex() {
        var mapper = mock(KnowledgeMapper.class);
        var search = new KnowledgeRetriever(mapper, mock(KnowledgeVectorClient.class), mock(PythonRagClient.class), false);
        assertThat(search.retrieve(0L, null, "内部资料", System.nanoTime() + 5_000_000_000L, true)).isEmpty();
        verifyNoInteractions(mapper);
    }
}
