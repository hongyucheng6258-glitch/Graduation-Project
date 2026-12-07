package com.campus.platform.module.ai.faq;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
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
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * FAQ 专用向量客户端：独立 Qdrant 集合，避免与知识库文档向量混用。
 * payload 只有 faq_id / variant / version，正文始终回 MySQL 取。
 */
@Component
@ConditionalOnProperty(name = "campus.faq.enabled", havingValue = "true")
public class FaqVectorClient {
    private static final MediaType JSON = MediaType.get("application/json");
    private final OkHttpClient http = new OkHttpClient.Builder()
            .callTimeout(Duration.ofSeconds(15)).followRedirects(false).build();
    private final ObjectMapper json;
    private final String embeddingUrl;
    private final String embeddingModel;
    private final String collectionUrl;
    private final int maxQuestionChars;
    private volatile Boolean collectionReady;

    FaqVectorClient(ObjectMapper json,
                    @Value("${campus.faq.embedding-url:http://127.0.0.1:11434}") String embeddingUrl,
                    @Value("${campus.faq.embedding-model:bge-small-zh-v1.5-onnx}") String embeddingModel,
                    @Value("${campus.faq.qdrant-url:http://127.0.0.1:6333}") String qdrantUrl,
                    @Value("${campus.faq.collection:campus_faq_bge_small_onnx_v1}") String collection,
                    @Value("${campus.faq.max-question-chars:400}") int maxQuestionChars) {
        if (!collection.matches("[A-Za-z0-9_-]+")) {
            throw new IllegalArgumentException("FAQ 向量集合名无效");
        }
        if (maxQuestionChars < 40 || maxQuestionChars > 2000) {
            throw new IllegalArgumentException("FAQ 问题长度须在 40 至 2000 字符之间");
        }
        this.json = json;
        this.embeddingUrl = embeddingUrl.replaceAll("/+$", "") + "/api/embed";
        this.embeddingModel = embeddingModel;
        this.collectionUrl = qdrantUrl.replaceAll("/+$", "") + "/collections/" + collection;
        this.maxQuestionChars = maxQuestionChars;
    }

    record Hit(long faqId, String version, double score) {}

    List<JsonNode> embed(List<String> input) {
        ObjectNode body = json.createObjectNode().put("model", embeddingModel);
        var texts = body.putArray("input");
        input.forEach(texts::add);
        JsonNode embeddings = request("POST", embeddingUrl, body, "向量模型", false).path("embeddings");
        if (!embeddings.isArray() || embeddings.size() != input.size()) {
            throw failure("向量模型返回了无效的向量");
        }
        List<JsonNode> vectors = new ArrayList<>();
        for (JsonNode vector : embeddings) {
            if (!vector.isArray() || vector.isEmpty()) {
                throw failure("向量模型返回了空向量");
            }
            vectors.add(vector);
        }
        return vectors;
    }

    String truncate(String question) {
        if (question == null) return "";
        int points = question.codePointCount(0, question.length());
        if (points <= maxQuestionChars) return question.strip();
        return question.substring(0, question.offsetByCodePoints(0, maxQuestionChars)).strip();
    }

    /** 整体替换一条 FAQ 的向量：先按 faq_id 删除旧点，再写入新版本。 */
    void replace(long faqId, String version, List<String> questions, List<JsonNode> vectors) {
        ensureCollection(vectors.get(0).size());
        delete(faqId);
        ObjectNode body = json.createObjectNode();
        var points = body.putArray("points");
        for (int i = 0; i < questions.size(); i++) {
            var point = points.addObject().put("id", UUID.randomUUID().toString());
            point.set("vector", vectors.get(i));
            point.putObject("payload")
                    .put("faq_id", faqId)
                    .put("variant", i)
                    .put("version", version);
        }
        request("PUT", collectionUrl + "/points?wait=true", body, "向量数据库", false);
    }

    List<Hit> search(String question) {
        JsonNode vector = embed(List.of(truncate(question))).get(0);
        ObjectNode body = json.createObjectNode().put("limit", 20).put("with_payload", true);
        body.set("query", vector);
        var response = request("POST", collectionUrl + "/points/query", body, "向量数据库", true);
        if (response == null) {
            return List.of();
        }
        List<Hit> hits = new ArrayList<>();
        response.path("result").path("points").forEach(point -> {
            long faqId = point.path("payload").path("faq_id").asLong();
            if (faqId > 0) {
                hits.add(new Hit(faqId, point.path("payload").path("version").asText(null),
                        point.path("score").asDouble()));
            }
        });
        return hits;
    }

    void delete(long faqId) {
        ObjectNode body = json.createObjectNode();
        var must = body.putObject("filter").putArray("must");
        var condition = must.addObject().put("key", "faq_id");
        condition.putObject("match").put("value", faqId);
        request("POST", collectionUrl + "/points/delete?wait=true", body, "向量数据库", true);
    }

    private synchronized void ensureCollection(int size) {
        if (Boolean.TRUE.equals(collectionReady)) {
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
            throw failure("FAQ 向量维度不匹配，请更换集合并重建索引");
        }
        collectionReady = Boolean.TRUE;
    }

    private JsonNode request(String method, String url, ObjectNode body, String service, boolean allow404) {
        return request(method, url, body, service, allow404, Set.of());
    }

    private JsonNode request(String method, String url, ObjectNode body, String service, boolean allow404,
                             Set<Integer> acceptedCodes) {
        Request request = new Request.Builder().url(url)
                .method(method, body == null ? null : RequestBody.create(body.toString(), JSON)).build();
        var call = http.newCall(request);
        call.timeout().timeout(15, TimeUnit.SECONDS);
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
