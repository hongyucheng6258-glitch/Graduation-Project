package com.campus.platform.module.ai.mapper;

import org.apache.ibatis.annotations.*;

@Mapper
public interface PdfParseMapper {
    record Job(long pdfId, int attempts, int runAttempts) {}
    record Progress(String state, int attempts, String error) {}

    @Insert("INSERT INTO pdf_parse_job(pdf_id,state) VALUES(#{id},'QUEUED')")
    int enqueue(long id);

    @Select("SELECT state,attempts,error_message AS error FROM pdf_parse_job WHERE pdf_id=#{id}")
    Progress progress(long id);

    @Select("""
            SELECT pdf_id,attempts,run_attempts FROM pdf_parse_job
            WHERE state IN ('QUEUED','RUNNING') AND available_at <= NOW()
            ORDER BY available_at,pdf_id LIMIT 1 FOR UPDATE SKIP LOCKED
            """)
    Job lockNext();

    @Update("""
            UPDATE pdf_parse_job SET state='RUNNING',attempts=attempts+1,run_attempts=run_attempts+1,
                available_at=DATE_ADD(NOW(), INTERVAL 5 MINUTE), error_message=NULL WHERE pdf_id=#{id}
            """)
    int claim(long id);

    @Update("""
            UPDATE pdf_parse_job SET state=#{state},error_message=#{error},
                available_at=DATE_ADD(NOW(),INTERVAL 5 SECOND)
            WHERE pdf_id=#{id} AND attempts=#{attempt} AND state='RUNNING'
            """)
    int finish(@Param("id") long id, @Param("attempt") int attempt,
               @Param("state") String state, @Param("error") String error);

    @Update("""
            UPDATE pdf_document SET status=#{status},page_count=#{pages},text_content=#{text}
            WHERE id=#{id} AND status=0
            """)
    int save(@Param("id") long id, @Param("status") int status,
             @Param("pages") int pages, @Param("text") String text);

    @Update("""
            UPDATE pdf_parse_job j JOIN pdf_document d ON j.pdf_id=d.id
            SET j.state='QUEUED',j.run_attempts=0,j.available_at=NOW(),j.error_message=NULL,d.status=0
            WHERE j.pdf_id=#{id} AND d.user_id=#{user} AND d.status=2 AND j.state='FAILED'
            """)
    int retry(@Param("id") long id, @Param("user") long user);
}
