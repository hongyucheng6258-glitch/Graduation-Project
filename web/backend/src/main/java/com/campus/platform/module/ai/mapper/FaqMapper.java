package com.campus.platform.module.ai.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.platform.module.ai.entity.Faq;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;

/**
 * FAQ Mapper：CRUD 走 BaseMapper，索引状态流转用显式 SQL（单机 + 行锁即可保证幂等）。
 */
@Mapper
public interface FaqMapper extends BaseMapper<Faq> {

    /** 取一条待索引记录并加行锁，避免重复消费。 */
    @Select("""
            SELECT id FROM ai_faq
            WHERE index_state='PENDING' AND enabled=1
            ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
            """)
    List<Long> lockPending();

    @Update("UPDATE ai_faq SET index_state='INDEXING', index_attempts=index_attempts+1 WHERE id=#{id}")
    int markIndexing(@Param("id") long id);

    @Update("""
            UPDATE ai_faq SET index_state='READY', index_error=NULL, vector_version=#{version}
            WHERE id=#{id}
            """)
    int markReady(@Param("id") long id, @Param("version") String version);

    @Update("UPDATE ai_faq SET index_state='FAILED', index_error=#{error} WHERE id=#{id}")
    int markFailed(@Param("id") long id, @Param("error") String error);

    @Update("""
            UPDATE ai_faq SET index_state='PENDING', index_error=NULL, index_attempts=0
            WHERE id=#{id}
            """)
    int markPending(@Param("id") long id);

    @Update("""
            UPDATE ai_faq SET index_state='PENDING', index_error=NULL, index_attempts=0
            WHERE enabled=1
            """)
    int markAllPending();

    @Update("UPDATE ai_faq SET hit_count=hit_count+1, last_hit_at=NOW() WHERE id=#{id}")
    int incrementHit(@Param("id") long id);
}
