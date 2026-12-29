package com.campus.platform.module.admin.mapper;

import org.apache.ibatis.annotations.Select;
import java.util.List;

public interface OutcomeMapper {
    record Measure(String code, long completed, long total) {}

    @Select("""
        SELECT 'attendance',COUNT(s.id),COUNT(*) FROM activity_member m JOIN activity a ON a.id=m.activity_id
          LEFT JOIN activity_signin s ON s.activity_id=m.activity_id AND s.user_id=m.user_id
          WHERE m.status=1 AND a.audit_status=1 AND a.status<>3 AND (a.status=2 OR a.end_time<=NOW())
        UNION ALL SELECT 'found',COUNT(IF(status=1,1,NULL)),COUNT(*) FROM lost_found WHERE type=0 AND audit_status=1 AND status IN(0,1)
        UNION ALL SELECT 'exchange',COUNT(IF(status=3,1,NULL)),COUNT(*) FROM idle_appointment WHERE status IN(1,3,4)
        UNION ALL SELECT 'ai',COUNT(IF(status=0,1,NULL)),COUNT(*) FROM ai_call_log WHERE create_time>=DATE_SUB(NOW(),INTERVAL 7 DAY)
        UNION ALL SELECT 'study',COUNT(IF(owner_check=1 AND peer_check=1,1,NULL)),COUNT(*) FROM campus_plan WHERE kind='study' AND accepted=1 AND ends<=NOW()
        """)
    List<Measure> results();

    // The standalone Compose installation can run without the agent migrations.
    @Select("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='agent_run'")
    int agentTable();

    @Select("SELECT 'agent',COUNT(IF(status='OK',1,NULL)),COUNT(*) FROM agent_run WHERE created_at>=DATE_SUB(NOW(),INTERVAL 7 DAY)")
    Measure agent();
}
