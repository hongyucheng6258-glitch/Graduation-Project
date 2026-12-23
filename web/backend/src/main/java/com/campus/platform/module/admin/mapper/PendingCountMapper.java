package com.campus.platform.module.admin.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface PendingCountMapper {
    record Row(String category, long total, long risky) {}

    // A single snapshot, one scan per queue. AI review is a subset of the five content queues.
    @Select("""
            SELECT 'idle' AS category, COUNT(*) AS total, COUNT(CASE WHEN ai_risk_level>=1 THEN 1 END) AS risky
                FROM idle_item WHERE audit_status=0
            UNION ALL SELECT 'activity', COUNT(*), COUNT(CASE WHEN ai_risk_level>=1 THEN 1 END)
                FROM activity WHERE audit_status=0
            UNION ALL SELECT 'lostfound', COUNT(*), COUNT(CASE WHEN ai_risk_level>=1 THEN 1 END)
                FROM lost_found WHERE audit_status=0
            UNION ALL SELECT 'post', COUNT(*), COUNT(CASE WHEN ai_risk_level>=1 THEN 1 END)
                FROM post WHERE audit_status=0
            UNION ALL SELECT 'partner', COUNT(*), COUNT(CASE WHEN ai_risk_level>=1 THEN 1 END)
                FROM study_partner WHERE audit_status=0
            UNION ALL SELECT 'report', COUNT(*), 0 FROM report WHERE status=0
            """)
    List<Row> countQueues();
}
