package com.campus.platform.module.upload.mapper;

import com.campus.platform.module.upload.entity.UploadResource;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface UploadResourceMapper extends BaseMapper<UploadResource> {
    @Select("""
            <script>
            SELECT id FROM upload_resource
            WHERE id IN <foreach collection="refs" item="ref" open="(" separator="," close=")">#{ref}</foreach>
              AND owner_user_id=#{owner} AND resource_type='image' AND file_size &lt;= #{maxBytes}
              AND (biz_type IS NULL OR (biz_type=#{type} AND biz_id=#{bizId}))
            ORDER BY id FOR UPDATE
            </script>
            """)
    List<Long> lockImages(@Param("owner") long owner, @Param("type") String type, @Param("bizId") long bizId,
                          @Param("refs") List<Long> refs, @Param("maxBytes") int maxBytes);

    @Update("""
            <script>
            UPDATE upload_resource SET biz_type=#{type},biz_id=#{bizId}
            WHERE owner_user_id=#{owner} AND biz_type IS NULL AND id IN
            <foreach collection="refs" item="ref" open="(" separator="," close=")">#{ref}</foreach>
            </script>
            """)
    int bindImages(@Param("owner") long owner, @Param("type") String type, @Param("bizId") long bizId,
                   @Param("refs") List<Long> refs);

    // The current record must still reference this exact image, even if an older edit bound it.
    @Select("""
            SELECT r.resource_url FROM upload_resource r
            WHERE r.id=#{id} AND r.resource_type='image' AND (
                (r.biz_type='idle' AND EXISTS(SELECT 1 FROM idle_item i
                    WHERE i.id=r.biz_id AND i.user_id=r.owner_user_id
                      AND (#{admin} OR i.user_id=#{owner} OR (i.audit_status=1 AND i.status!=3))
                      AND JSON_CONTAINS(i.images,JSON_QUOTE(#{url}))))
             OR (r.biz_type='activity' AND EXISTS(SELECT 1 FROM activity a
                    WHERE a.id=r.biz_id AND a.user_id=r.owner_user_id
                      AND (#{admin} OR a.user_id=#{owner} OR (a.audit_status=1 AND a.status!=3))
                      AND JSON_CONTAINS(a.images,JSON_QUOTE(#{url}))))
             OR (r.biz_type='lostfound' AND EXISTS(SELECT 1 FROM lost_found l
                    WHERE l.id=r.biz_id AND l.user_id=r.owner_user_id
                      AND (#{admin} OR l.user_id=#{owner} OR l.audit_status=1)
                      AND JSON_CONTAINS(l.images,JSON_QUOTE(#{url}))))
             OR (r.biz_type='post' AND EXISTS(SELECT 1 FROM post p
                    WHERE p.id=r.biz_id AND p.user_id=r.owner_user_id
                      AND (#{admin} OR p.user_id=#{owner} OR p.audit_status=1)
                      AND JSON_CONTAINS(p.images,JSON_QUOTE(#{url}))))
            )
            """)
    String publicationImage(@Param("id") long id, @Param("owner") Long owner,
                            @Param("admin") boolean admin, @Param("url") String url);

    @Select("SELECT * FROM upload_resource WHERE resource_url = #{url} LIMIT 1")
    UploadResource findByUrl(@Param("url") String url);

    @Update("UPDATE upload_resource SET biz_type = #{bizType}, biz_id = #{bizId} " +
            "WHERE id = #{id} AND owner_user_id = #{ownerUserId} AND biz_type IS NULL")
    int bindIfUnbound(@Param("id") Long id, @Param("ownerUserId") Long ownerUserId,
                      @Param("bizType") String bizType, @Param("bizId") Long bizId);
}
