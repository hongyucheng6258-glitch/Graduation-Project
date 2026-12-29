package com.campus.platform.module.agenda.mapper;

import org.apache.ibatis.annotations.Select;
import java.time.LocalDateTime;
import java.util.List;

public interface DiscoveryMapper {
    record Marker(Long id,String kind,String title,String location,LocalDateTime time) {}
    @Select("""
        (SELECT id,'activity' kind,title,location,start_time AS happens FROM activity
         WHERE audit_status=1 AND status IN (0,1) AND location<>'' AND
         (end_time>NOW() OR (end_time IS NULL AND start_time>=NOW()))
         ORDER BY start_time LIMIT 150)
        UNION ALL
        (SELECT id,IF(type=1,'found','lost'),title,location,happen_time FROM lost_found
         WHERE audit_status=1 AND status=0 AND location<>'' AND create_time>=DATE_SUB(NOW(),INTERVAL 30 DAY)
         ORDER BY id DESC LIMIT 150)
        """)
    List<Marker> markers();

    record Swap(long itemId,String title,String mine,String wanted,Double rating,Long reviews) {}
    @Select("""
        SELECT b.id,b.title,a.title,b.expect_item,
            (SELECT ROUND(AVG(r.score),1) FROM idle_review r WHERE r.to_user_id=b.user_id),
            (SELECT COUNT(*) FROM idle_review r WHERE r.to_user_id=b.user_id)
        FROM idle_item a JOIN idle_item b ON a.user_id<>b.user_id
        WHERE a.user_id=#{uid} AND a.status=0 AND a.audit_status=1 AND b.status=0 AND b.audit_status=1
          AND CHAR_LENGTH(TRIM(a.expect_item))>=2 AND CHAR_LENGTH(TRIM(b.expect_item))>=2
          AND (LOCATE(TRIM(a.expect_item),b.title)>0 OR LOCATE(b.title,a.expect_item)>0)
          AND (LOCATE(TRIM(b.expect_item),a.title)>0 OR LOCATE(a.title,b.expect_item)>0)
          AND NOT EXISTS (SELECT 1 FROM user_block u WHERE (u.user_id=a.user_id AND u.blocked_user_id=b.user_id)
                         OR (u.user_id=b.user_id AND u.blocked_user_id=a.user_id))
        ORDER BY b.id DESC LIMIT 12
        """)
    List<Swap> swaps(long uid);
}
