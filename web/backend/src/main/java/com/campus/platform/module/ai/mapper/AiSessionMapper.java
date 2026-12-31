package com.campus.platform.module.ai.mapper;

import com.campus.platform.module.ai.entity.AiSession;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;
import org.apache.ibatis.annotations.Param;

/**
 * AiSession Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 */
@Mapper
public interface AiSessionMapper extends BaseMapper<AiSession> {
    // Only the first saved question can name an untitled chat. Do not replace a user's rename.
    @Update("""
            UPDATE ai_session SET title = #{title}
            WHERE id = #{id} AND scene = 'chat' AND title = '新会话'
              AND #{messageId} = (SELECT MIN(id) FROM ai_message WHERE session_id = #{id} AND role = 'user')
            """)
    int titleFromFirstQuestion(@Param("id") Long id, @Param("messageId") Long messageId, @Param("title") String title);

    @Select("SELECT * FROM ai_session WHERE id = #{id} FOR UPDATE")
    AiSession selectByIdForUpdate(@Param("id") Long id);
}
