package com.campus.platform.module.ai.rag;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.ai.mapper.KnowledgeMapper;
import org.apache.ibatis.datasource.unpooled.UnpooledDataSource;
import org.apache.ibatis.mapping.Environment;
import org.apache.ibatis.session.Configuration;
import org.apache.ibatis.session.SqlSessionFactoryBuilder;
import org.apache.ibatis.transaction.jdbc.JdbcTransactionFactory;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.sql.DriverManager;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** Opt in on a local test instance only. Each run owns a new, disposable schema. */
@EnabledIfEnvironmentVariable(named = "CAMPUS_EVAL_MYSQL_PORT", matches = "[0-9]{1,5}")
class HybridRetrievalMysqlTest {
    @Test
    void evaluateChineseSearchWithRealMapperAndUnavailableVectorService() throws Exception {
        String url = "jdbc:mysql://127.0.0.1:" + System.getenv("CAMPUS_EVAL_MYSQL_PORT") + "/";
        String password = System.getenv("CAMPUS_EVAL_MYSQL_PASSWORD");
        String db = "campus_eval_" + UUID.randomUUID().toString().replace("-", "");
        try (var connection = DriverManager.getConnection(url, "root", password);
             var sql = connection.createStatement()) {
            sql.execute("CREATE DATABASE " + db + " CHARACTER SET utf8mb4");
            try {
                var source = new UnpooledDataSource("com.mysql.cj.jdbc.Driver", url + db, "root", password);
                Flyway.configure().dataSource(source).load().migrate();
                var config = new Configuration(new Environment("eval", new JdbcTransactionFactory(), source));
                config.setMapUnderscoreToCamelCase(true);
                config.addMapper(KnowledgeMapper.class);
                try (var session = new SqlSessionFactoryBuilder().build(config).openSession(true)) {
                    try (var insert = session.getConnection().createStatement()) {
                        insert.executeUpdate("""
                            INSERT INTO pdf_document(id,user_id,file_name,file_url) VALUES
                            (1,7,'馆藏.pdf',''),(2,7,'研讨.pdf',''),(3,8,'借阅.pdf',''),(4,9,'内部.pdf',''),
                            (5,7,'撤回.pdf',''),(6,7,'实验.pdf',''),(7,7,'误差.pdf',''),(8,7,'活动.pdf','')
                            """);
                        insert.executeUpdate("""
                            INSERT INTO kb_document(id,pdf_id,owner_id,scope,state,active_version) VALUES
                            (1,1,7,'PUBLIC','READY','v'),(2,2,7,'PRIVATE','READY','v'),(3,3,8,'PRIVATE','READY','v'),
                            (4,4,9,'ADMIN','READY','v'),(5,5,7,'PUBLIC','DELETED','v'),(6,6,7,'PUBLIC','READY','v'),
                            (7,7,7,'PUBLIC','READY','v'),(8,8,7,'PUBLIC','READY','v')
                            """);
                        insert.executeUpdate("""
                            INSERT INTO kb_chunk(id,document_id,version,page_number,body) VALUES
                            ('a',1,'v',1,'馆藏检索后记下索书号，到对应楼层查找。'),
                            ('b',2,'v',3,'小组讨论前先确认研讨室的可预约时段。'),
                            ('c',3,'v',1,'研讨室预约 其他学生的资料'),
                            ('d',4,'v',1,'研讨室预约 内部管理规则'),
                            ('e',5,'v',1,'研讨室预约 撤回的文档'),
                            ('old',2,'old',1,'研讨室预约 此版本已经过期'),
                            ('f',6,'v',2,'记录设备型号和仪器分度值，保存实验原始数据。'),
                            ('g',7,'v',2,'实验复盘时分别说明系统误差和随机误差。'),
                            ('h',8,'v',4,'活动报名后到现场扫描签到二维码。')
                            """);
                    }
                    var mapper = session.getMapper(KnowledgeMapper.class);
                    var vectors = mock(KnowledgeVectorClient.class);
                    var python = mock(PythonRagClient.class);
                    when(python.fallback()).thenReturn(true);
                    when(vectors.search(anyLong(), nullable(Long.class), anyString(), anyLong()))
                            .thenThrow(new BizException(ResultCode.AI_INVOKE_FAIL));
                    var search = new KnowledgeRetriever(mapper, vectors, python, true);
                    record Case(String question, long target) {}
                    var cases = List.of(new Case("馆藏检索后要记下什么？", 1), new Case("如何预约研讨室", 2),
                            new Case("仪器分度值", 6), new Case("随机误差", 7), new Case("签到二维码", 8));
                    for (var example : cases) {
                        var hits = search.retrieve(7L, null, example.question(), System.nanoTime() + 5_000_000_000L, false);
                        assertThat(hits).as(example.question()).isNotEmpty();
                        assertThat(hits.getFirst().documentId()).as(example.question()).isEqualTo(example.target());
                    }
                    assertThat(mapper.keywordIds("研讨室预约", 0, 7L, null)).containsExactly("b");
                    assertThat(mapper.keywordIds("研讨室预约", 0, 8L, null)).containsExactly("c");
                    assertThat(mapper.keywordIds("研讨室预约", 1, 0L, null)).containsExactly("d");
                    assertThat(mapper.keywordIds("研讨室预约", 0, 7L, 1L)).isEmpty();
                    assertThat(mapper.findEvidence(List.of("d", "e", "old", "b", "c"), 0, 7L, null))
                            .extracting(IKnowledgeService.Evidence::page).containsExactly(3);
                }
            } finally {
                sql.execute("DROP DATABASE " + db);
            }
        }
    }
}
