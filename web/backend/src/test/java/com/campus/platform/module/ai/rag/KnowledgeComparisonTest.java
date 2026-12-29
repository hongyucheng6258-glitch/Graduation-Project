package com.campus.platform.module.ai.rag;

import com.campus.platform.config.CampusAgentRagProperties;
import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import okhttp3.OkHttpClient;
import org.apache.ibatis.datasource.unpooled.UnpooledDataSource;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.apache.ibatis.transaction.jdbc.JdbcTransactionFactory;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/** Same corpus and two fixed queries per section for each ranker. No hosted LLM or production DB. */
@EnabledIfEnvironmentVariable(named="CAMPUS_EVAL_MYSQL_PORT", matches="[0-9]{1,5}")
@EnabledIfEnvironmentVariable(named="CAMPUS_EVAL_EMBED_PORT", matches="[0-9]{1,5}")
class KnowledgeComparisonTest {
    private static final List<String> QUERIES = List.of(
        "活动报名前要看哪些信息", "怎么知道讲座还有没有空位",
        "活动报名后去哪里看结果", "通过审核到现场后怎么签到",
        "如何发布活动草稿", "自己办的读书会交上去之后在哪看进度",
        "怎么查看对方想交换什么", "换东西前要核对哪些情况",
        "怎么提交闲置预约", "卖家还没同意去哪里看我发出的请求",
        "在哪里给交换打分", "线下交接完成后如何评价",
        "捡到东西如何登记", "找校园卡能公开完整学号吗",
        "申请认领时需要说什么", "如何向捡到东西的人证明是我的",
        "认领后怎么确认找回", "对方答应还给我就可以点已找回吗",
        "想找学习搭子", "想和同学一起备考要写清哪些要求",
        "在互助问答里怎么采纳", "发题求助应该描述哪些背景",
        "AI 对作业的回答能直接信吗", "谁决定课程的评分规则",
        "校园动态怎么发照片", "公开同学合照前需要注意什么",
        "如何复制原动态链接", "想收藏同学发的动态",
        "动态右上角怎么举报", "如何私下联系发帖的同学",
        "校园向导在哪里", "查实时活动时输入什么更好",
        "上传 PDF 之后如何核对页码", "只有扫描图片的课件怎么用",
        "公共资料和个人课件怎么区分", "生成确认卡就自动提交了吗"
    );
    private static final class Metrics {
        int first, top3;
        void check(List<String> items, String target) {
            int at = items.indexOf(target);
            if (at == 0) first++;
            if (at >= 0 && at < 3) top3++;
        }
        void report(String name) {
            System.out.printf("RETRIEVAL %s top1=%d top3=%d n=%d%n", name, first, top3, QUERIES.size());
            assertThat(top3).isPositive().isGreaterThanOrEqualTo(first);
        }
    }

    @Test
    void compareRetrieval() throws Exception {
        var file = Path.of("../../docker/demo/knowledge/资料原文.md");
        var parts = Files.readString(file).split("(?m)^### ");
        List<String> corpus = Arrays.stream(parts).skip(1).map(p -> p.split("(?m)^## ")[0].strip()).toList();
        assertThat(corpus.size() * 2).isEqualTo(QUERIES.size());
        String base = "jdbc:mysql://127.0.0.1:" + System.getenv("CAMPUS_EVAL_MYSQL_PORT") + "/";
        String password = System.getenv("CAMPUS_EVAL_MYSQL_PASSWORD");
        String db = "campus_retrieval_" + UUID.randomUUID().toString().replace("-", "");
        try (var conn = DriverManager.getConnection(base, "root", password);
             var admin = conn.createStatement()) {
            admin.execute("CREATE DATABASE " + db + " CHARACTER SET utf8mb4");
            try {
                var source = new UnpooledDataSource("com.mysql.cj.jdbc.Driver", base + db, "root", password);
                Flyway.configure().dataSource(source).load().migrate();
                var config = new Configuration(new Environment("eval", new JdbcTransactionFactory(), source));
                config.addMapper(KnowledgeMapper.class);
                try (var session = new SqlSessionFactoryBuilder().build(config).openSession(true);
                     var sql = session.getConnection().createStatement();
                     var insert = session.getConnection().prepareStatement(
                         "INSERT INTO kb_chunk(id,document_id,version,page_number,body) VALUES (?,1,'v',?,?)")) {
                    sql.executeUpdate("INSERT INTO pdf_document(id,user_id,file_name,file_url) VALUES (1,7,'指南.pdf','')");
                    sql.executeUpdate("INSERT INTO kb_document(id,pdf_id,owner_id,scope,state,active_version) VALUES (1,1,7,'PUBLIC','READY','v')");
                    for (int i = 0; i < corpus.size(); i++) {
                        insert.setString(1, String.valueOf(i));
                        insert.setInt(2, i + 1);
                        insert.setString(3, corpus.get(i));
                        insert.executeUpdate();
                    }
                    evaluate(session.getMapper(KnowledgeMapper.class), corpus);
                }
            } finally {
                admin.execute("DROP DATABASE " + db);
            }
        }
    }

    private void evaluate(KnowledgeMapper mapper, List<String> corpus) {
        var properties = new CampusAgentRagProperties(true, "local", true, 640,
                "http://127.0.0.1:" + System.getenv("CAMPUS_EVAL_EMBED_PORT"), "bge-small-zh-v1.5-onnx",
                "http://127.0.0.1:6333", "eval", 0.40, 2200);
        var client = new KnowledgeVectorClient(new ObjectMapper(), new OkHttpClient(), properties, "");
        List<String> input = new ArrayList<>(corpus);
        input.addAll(QUERIES);
        List<JsonNode> vectors = new ArrayList<>();
        for (int i = 0; i < input.size(); i += 16) {
            vectors.addAll(client.embed(input.subList(i, Math.min(i + 16, input.size()))));
        }
        var keyword = new Metrics();
        var semantic = new Metrics();
        var fusion = new Metrics();
        for (int i = 0; i < QUERIES.size(); i++) {
            String target = String.valueOf(i / 2);
            var words = mapper.keywordIds(KnowledgeRetriever.keywordQuery(QUERIES.get(i)), 0, 7L, null);
            var scores = new LinkedHashMap<String, Double>();
            for (int j = 0; j < corpus.size(); j++) {
                scores.put(String.valueOf(j), cosine(vectors.get(j), vectors.get(corpus.size() + i)));
            }
            var ranked = scores.entrySet().stream().filter(e -> e.getValue() >= properties.minScore())
                    .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                    .limit(15).map(Map.Entry::getKey).toList();
            keyword.check(words, target);
            semantic.check(ranked, target);
            fusion.check(KnowledgeRetriever.merge(ranked, words), target);
        }
        keyword.report("mysql");
        semantic.report("bge");
        fusion.report("rrf");
    }

    private static double cosine(JsonNode a, JsonNode b) {
        double dot = 0, aa = 0, bb = 0;
        for (int i = 0; i < a.size(); i++) {
            double x = a.get(i).asDouble(), y = b.get(i).asDouble();
            dot += x * y;
            aa += x * x;
            bb += y * y;
        }
        return dot / Math.sqrt(aa * bb);
    }
}
