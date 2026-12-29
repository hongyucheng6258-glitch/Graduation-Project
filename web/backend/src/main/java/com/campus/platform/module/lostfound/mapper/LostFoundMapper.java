package com.campus.platform.module.lostfound.mapper;

import com.campus.platform.module.lostfound.entity.LostFound;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

/**
 * LostFound Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 *
 * <p>P1 第6项修复：新增行锁查询，供认领流程在事务内对父行加排他锁，
 * 串行化同一招领信息上的并发认领申请（防止并发 double-claim）。
 */
@Mapper
public interface LostFoundMapper extends BaseMapper<LostFound> {
    @Select("""
        SELECT id,user_id,type,title,LEFT(description,300) description,location,happen_time FROM lost_found lf
        WHERE type=#{type} AND audit_status=1 AND status=0 AND id>#{cursor} AND user_id<>#{uid}
          AND NOT EXISTS (SELECT 1 FROM user_block b WHERE
            (b.user_id=#{uid} AND b.blocked_user_id=lf.user_id) OR (b.user_id=lf.user_id AND b.blocked_user_id=#{uid}))
        ORDER BY id LIMIT 200
        """)
    java.util.List<LostFound> candidates(@Param("type") int type,@Param("uid") long uid,@Param("cursor") long cursor);
    @Select("SELECT resource_url FROM upload_resource WHERE id=#{photo} AND owner_user_id=#{uid} AND resource_type='image'")
    String ownPhoto(@Param("uid") long uid,@Param("photo") long photo);
    @Select("SELECT images FROM lost_found WHERE id=#{id} AND audit_status=1 AND status=0")
    String cover(long id);

    @Update("INSERT INTO lost_match_queue(item_id) VALUES(#{id}) ON DUPLICATE KEY UPDATE attempts=0,queued_at=NOW()")
    void enqueue(long id);
    @Select("SELECT item_id FROM lost_match_queue WHERE attempts<5 ORDER BY attempts,queued_at LIMIT 12")
    java.util.List<Long> nextMatches();
    @Update("DELETE FROM lost_match_queue WHERE item_id=#{id}")
    int dequeue(long id);
    @Update("UPDATE lost_match_queue SET attempts=attempts+1 WHERE item_id=#{id}")
    int retry(long id);
    @Update("INSERT IGNORE INTO lost_match_pair(lost_id,found_id,score) VALUES(#{lost},#{found},#{score})")
    int recordPair(@Param("lost") long lost,@Param("found") long found,@Param("score") int score);

    // Return just the cover reference for inline uploads; keep legacy URLs readable.
    @Select("""
            SELECT id,type,title,happen_time,create_time,location,
                   CASE WHEN LEFT(images,13)='["data:image/' THEN JSON_ARRAY(CONCAT('/api/media/lostfound/',id,'/0'))
                        ELSE images END AS images
            FROM lost_found
            WHERE audit_status=#{approved} AND status=#{status} ORDER BY id DESC LIMIT 2
            """)
    java.util.List<LostFound> homeCards(@Param("approved") int approved, @Param("status") int status);



    /** 行级排他锁查询：SELECT ... FOR UPDATE（须在事务内调用） */
    @Select("SELECT * FROM lost_found WHERE id = #{id} FOR UPDATE")
    LostFound selectByIdForUpdate(java.lang.Long id);
    @Update("""
            UPDATE lost_found SET status=#{target} WHERE id=#{id} AND status=#{source}
              AND NOT EXISTS (SELECT 1 FROM lost_found_claim c
                              WHERE c.lost_found_id=#{id} AND c.status IN (0,1,3))
            """)
    int changeListing(@Param("id") Long id, @Param("source") int source, @Param("target") int target);
}
