package com.campus.platform.module.ai.rag;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.config.CampusAgentRagProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Component
@ConditionalOnProperty(name = "campus.agent.rag.enabled", havingValue = "true")
public class KnowledgeVectorClient {
    private static final MediaType JSON = MediaType.get("application/json");
    private final OkHttpClient http;
    private final ObjectMapper json;
    private final String embeddingUrl;
    private final String embeddingModel;
    private final String collectionUrl;
    private final List<String> readCollections;
    private final double minScore;
    private final int maxQueryChars;
    private volatile boolean collectionReady;

    KnowledgeVectorClient(ObjectMapper json, OkHttpClient okHttpClient, CampusAgentRagProperties properties,
                          @Value("${CAMPUS_AI_RAG_COLLECTION:}") String pythonCollection) {
        this.json = json;
        this.http = okHttpClient.newBuilder().callTimeout(Duration.ofSeconds(25)).build();
        this.embeddingUrl = properties.embeddingUrl().replaceAll("/+$", "") + "/api/embed";
        this.embeddingModel = properties.embeddingModel();
        String base = properties.qdrantUrl().replaceAll("/+$", "") + "/collections/";
        this.collectionUrl = base + properties.collection();
        if (pythonCollection.isBlank() && "python".equalsIgnoreCase(properties.provider())) {
            pythonCollection = "campus_bge_small_onnx_v1_py";
        }
        if (!pythonCollection.isBlank() && !pythonCollection.matches("[A-Za-z0-9_-]+")) {
            throw new IllegalArgumentException("Python 向量集合名无效");
        }
        this.readCollections = pythonCollection.isBlank() || pythonCollection.equals(properties.collection())
                ? List.of(collectionUrl) : List.of(collectionUrl, base + pythonCollection);
        this.minScore = properties.minScore();
        this.maxQueryChars = properties.queryChars();
    }

    List<JsonNode> embed(List<String> input) {
        return embed(input, System.nanoTime() + Duration.ofSeconds(25).toNanos());
    }

    private List<JsonNode> embed(List<String> input, long deadline) {
        ObjectNode body = json.createObjectNode().put("model", embeddingModel).put("truncate", false);
        var texts = body.putArray("input");
        input.forEach(texts::add);
        JsonNode embeddings = request("POST", embeddingUrl, body, "向量模型", false, Set.of(), deadline).path("embeddings");
        if (!embeddings.isArray() || embeddings.size() != input.size()) {
            throw failure("向量模型返回了无效的向量");
        }
        List<JsonNode> result = new ArrayList<>();
        for (JsonNode vector : embeddings) {
            if (!vector.isArray() || vector.isEmpty()) {
                throw failure("向量模型返回了空向量");
            }
            result.add(vector);
        }
        return result;
    }

    void upsert(long docId, long ownerId, String scope, String version, List<String> ids, List<JsonNode> vectors) {
        ensureCollection(vectors.get(0).size());
        ObjectNode body = json.createObjectNode();
        var points = body.putArray("points");
        for (int i = 0; i < ids.size(); i++) {
            var point = points.addObject().put("id", ids.get(i));
            point.set("vector", vectors.get(i));
            point.putObject("payload").put("doc_id", docId).put("owner_id", ownerId)
                    .put("scope", scope).put("version", version);
        }
        request("PUT", collectionUrl + "/points?wait=true", body, "向量数据库", false);
    }

    List<String> search(long userId, Long docId, String question, long deadline) {
        return search(userId, docId, question, deadline, false);
    }

    List<String> search(long userId, Long docId, String question, long deadline, boolean internal) {
        int end = question.offsetByCodePoints(0, Math.min(maxQueryChars, question.codePointCount(0, question.length())));
        JsonNode vector = embed(List.of(question.substring(0, end)), deadline).get(0);
        ObjectNode body = json.createObjectNode().put("limit", 15).put("score_threshold", minScore);
        body.set("query", vector);
        var filter = body.putObject("filter");
        if (internal) {
            filter.putArray("must").add(condition("scope", "ADMIN"));
        } else {
            var access = filter.putArray("should");
            access.add(condition("scope", "PUBLIC"));
            var privateAccess = access.addObject().putArray("must");
            privateAccess.add(condition("scope", "PRIVATE"));
            privateAccess.add(condition("owner_id", userId));
        }
        if (docId != null) {
            filter.withArray("must").add(condition("doc_id", docId));
        }
        // Collections use the same embedding model and cosine distance. Embed only once.
        Map<String, Double> scores = new HashMap<>();
        boolean available = false;
        for (String url : readCollections) {
            var response = request("POST", url + "/points/query", body, "向量数据库", true, Set.of(), deadline);
            if (response == null) continue; // The other provider may never have indexed a document.
            available = true;
            var points = response.at("/result/points");
            if (!points.isArray()) throw failure("向量检索结果无效");
            for (var point : points) {
                if (!point.hasNonNull("id") || !point.path("score").isNumber()) throw failure("向量检索结果无效");
                scores.merge(point.get("id").asText(), point.get("score").asDouble(), Math::max);
            }
        }
        if (!available && docId != null) throw failure("文档向量索引不可用，请稍后重试");
        return scores.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed().thenComparing(Map.Entry::getKey))
                .limit(15).map(Map.Entry::getKey).toList();
    }

    void delete(long docId, String version) {
        ObjectNode body = json.createObjectNode();
        var must = body.putObject("filter").putArray("must");
        must.add(condition("doc_id", docId));
        if (version != null) {
            must.add(condition("version", version));
        }
        for (String url : readCollections) {
            request("POST", url + "/points/delete?wait=true", body, "向量数据库", true);
        }
    }

    private ObjectNode condition(String key, Object value) {
        ObjectNode condition = json.createObjectNode().put("key", key);
        condition.putObject("match").set("value", json.valueToTree(value));
        return condition;
    }

    private synchronized void ensureCollection(int size) {
        if (collectionReady) {
            return;
        }
        var current = request("GET", collectionUrl, null, "向量数据库", true);
        if (current == null) {
            ObjectNode definition = json.createObjectNode();
            definition.putObject("vectors").put("size", size).put("distance", "Cosine");
            request("PUT", collectionUrl, definition, "向量数据库", false, Set.of(409));
            current = request("GET", collectionUrl, null, "向量数据库", false);
        }
        if (current.at("/result/config/params/vectors/size").asInt(-1) != size) {
            throw failure("向量维度不匹配，请使用对应的知识库集合并重建索引");
        }
        collectionReady = true;
    }

    private JsonNode request(String method, String url, ObjectNode body, String service, boolean allow404) {
        return request(method, url, body, service, allow404, Set.of());
    }

    private JsonNode request(String method, String url, ObjectNode body, String service, boolean allow404,
                             Set<Integer> acceptedCodes) {
        return request(method, url, body, service, allow404, acceptedCodes,
                System.nanoTime() + Duration.ofSeconds(25).toNanos());
    }

    private JsonNode request(String method, String url, ObjectNode body, String service, boolean allow404,
                             Set<Integer> acceptedCodes, long deadline) {
        long remaining = Math.min(Duration.ofSeconds(25).toNanos(), deadline - System.nanoTime());
        if (remaining <= 0) {
            throw failure("知识库查询已超时");
        }
        Request request = new Request.Builder().url(url)
                .method(method, body == null ? null : RequestBody.create(body.toString(), JSON)).build();
        var call = http.newCall(request);
        call.timeout().timeout(remaining, TimeUnit.NANOSECONDS);
        try (var response = call.execute()) {
            if ((allow404 && response.code() == 404) || acceptedCodes.contains(response.code())) {
                return null;
            }
            if (!response.isSuccessful() || response.body() == null) {
                throw failure(service + "返回 HTTP " + response.code());
            }
            return json.readTree(response.body().byteStream());
        } catch (IOException e) {
            throw failure(service + "不可用或响应超时");
        }
    }

    private BizException failure(String message) {
        return new BizException(ResultCode.AI_INVOKE_FAIL, message);
    }
}
