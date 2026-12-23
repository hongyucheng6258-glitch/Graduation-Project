package com.campus.platform.module.report.mapper;

import com.campus.platform.module.report.entity.Report;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import java.util.List;

/**
 * Report Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 */
@Mapper
public interface ReportMapper extends BaseMapper<Report> {
    @org.apache.ibatis.annotations.Select("SELECT * FROM report WHERE id=#{id} FOR UPDATE")
    Report lockById(@org.apache.ibatis.annotations.Param("id") Long id);

    record Summary(Long id, String reporter, String studentNo, String title, String excerpt) {}

    /** Resolve only the current page. Each join has a target type and a primary key. */
    @Select("""
            <script>
            SELECT r.id, u.nickname AS reporter, u.student_no,
                   COALESCE(i.title,a.title,l.title,s.subject,q.title,
                       CONCAT('用户 ',COALESCE(NULLIF(t.nickname,''),t.student_no))) AS title,
                   COALESCE(i.description,a.description,l.description,p.content,c.content,s.intro,q.content) AS excerpt
            FROM report r
            LEFT JOIN `user` u ON u.id=r.reporter_id
            LEFT JOIN idle_item i ON r.target_type='idle' AND i.id=r.target_id
            LEFT JOIN activity a ON r.target_type='activity' AND a.id=r.target_id
            LEFT JOIN lost_found l ON r.target_type='lostfound' AND l.id=r.target_id
            LEFT JOIN post p ON r.target_type='post' AND p.id=r.target_id
            LEFT JOIN post_comment c ON r.target_type='comment' AND c.id=r.target_id
            LEFT JOIN study_partner s ON r.target_type='partner' AND s.id=r.target_id
            LEFT JOIN campus_question q ON r.target_type='qa' AND q.id=r.target_id
            LEFT JOIN `user` t ON r.target_type='user' AND t.id=r.target_id
            WHERE r.id IN
            <foreach collection="ids" item="id" open="(" close=")" separator=",">#{id}</foreach>
            </script>
            """)
    List<Summary> summaries(@Param("ids") List<Long> ids);

    /** 按举报类型聚合计数，避免看板饼图把整张举报表加载进内存 */
    @org.apache.ibatis.annotations.Select("SELECT reason_type AS reasonType, COUNT(*) AS total FROM report GROUP BY reason_type")
    java.util.List<java.util.Map<String, Object>> countByReasonType();
}
