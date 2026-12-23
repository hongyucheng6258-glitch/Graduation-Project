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
