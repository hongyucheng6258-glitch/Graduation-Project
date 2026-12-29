package com.campus.platform.module.agenda.mapper;

import com.campus.platform.module.agenda.AgendaService.Plan;
import org.apache.ibatis.annotations.*;
import java.time.LocalDateTime;
import java.util.List;

public interface AgendaMapper {
    record Task(long id, String kind, String title, String location, LocalDateTime startTime,
                LocalDateTime endTime, String state, String role, int checked, int partnerChecked) {
        public boolean blocking() { return "confirmed".equals(state); }
    }

    @Select("""
        SELECT p.id,p.kind,IF(p.peer_id=0,p.title,CONCAT(p.title,' · ',u.nickname)),p.location,p.starts,p.ends,
               IF(p.accepted=1,'confirmed',IF(p.owner_id=#{uid},'sent','invite')),
               IF(p.owner_id=#{uid},'owner','peer'),
               IF(p.owner_id=#{uid},p.owner_check,p.peer_check),
               IF(p.owner_id=#{uid},p.peer_check,p.owner_check)
        FROM campus_plan p LEFT JOIN user u ON u.id=IF(p.owner_id=#{uid},p.peer_id,p.owner_id)
        WHERE (p.owner_id=#{uid} OR p.peer_id=#{uid}) AND p.ends>#{start} AND p.starts<#{end}
          AND (p.accepted=1 OR p.starts>#{start})
        UNION ALL
        SELECT a.id,'handoff',i.title,h.location,h.meeting_at,DATE_ADD(h.meeting_at,INTERVAL 15 MINUTE),
               IF(h.confirmed=1,'confirmed',IF(h.proposed_by=#{uid},'sent','invite')),
               IF(a.buyer_id=#{uid},'buyer','seller'),0,0
        FROM idle_handoff h JOIN idle_appointment a ON a.id=h.appointment_id JOIN idle_item i ON i.id=a.item_id
        WHERE (a.buyer_id=#{uid} OR a.seller_id=#{uid}) AND a.status=1
          AND DATE_ADD(h.meeting_at,INTERVAL 15 MINUTE)>#{start} AND h.meeting_at<#{end}
          AND (h.confirmed=1 OR h.meeting_at>#{start})
        ORDER BY 5
        """)
    List<Task> timed(@Param("uid") long uid,@Param("start") LocalDateTime start,@Param("end") LocalDateTime end);

    @Select("""
        SELECT a.id,'offer',a.title,a.location,w.offer_until,NULL,'offered','',0,0
        FROM activity_waitlist w JOIN activity a ON a.id=w.activity_id
        WHERE w.user_id=#{uid} AND w.state='OFFERED' AND w.offer_until>#{now}
          AND a.audit_status=1 AND a.status IN (0,1) ORDER BY w.offer_until
        """)
    List<Task> offers(@Param("uid") long uid, @Param("now") LocalDateTime now);

    @Insert("""
        INSERT INTO campus_plan(owner_id,peer_id,kind,title,location,starts,ends,accepted)
        VALUES (#{uid},#{peer},#{p.kind},#{p.title},COALESCE(#{p.location},''),#{p.startTime},#{p.endTime},#{accepted})
        """)
    int add(@Param("uid") long uid,@Param("peer") long peer,@Param("p") Plan plan,@Param("accepted") int accepted);

    @Select("""
        SELECT p.user_id FROM study_partner p JOIN user u ON p.user_id=u.id
        WHERE p.id=#{id} AND p.status=0 AND p.audit_status=1 AND u.status=0
        """)
    Long peer(long id);

    record PrivatePlan(long id,String title,String kind,String location,LocalDateTime startTime,LocalDateTime endTime) {}
    @Select("""
        SELECT id,title,kind,location,starts,ends FROM campus_plan
        WHERE owner_id=#{uid} AND peer_id=0 AND ends>#{now} ORDER BY starts,id LIMIT 51 OFFSET #{offset}
        """)
    List<PrivatePlan> personal(@Param("uid") long uid,@Param("now") LocalDateTime now,@Param("offset") long offset);

    record Row(long ownerId,long peerId,String title,LocalDateTime starts,LocalDateTime ends,int accepted) {}
    @Select("SELECT owner_id,peer_id,title,starts,ends,accepted FROM campus_plan WHERE id=#{id} FOR UPDATE")
    Row lock(long id);
    @Update("UPDATE campus_plan SET accepted=1 WHERE id=#{id} AND accepted=0")
    int accept(long id);
    @Delete("DELETE FROM campus_plan WHERE id=#{id}")
    int remove(long id);
    @Update("UPDATE campus_plan SET owner_check=IF(owner_id=#{uid},1,owner_check), peer_check=IF(peer_id=#{uid},1,peer_check) WHERE id=#{id}")
    int checkIn(@Param("uid") long uid,@Param("id") long id);

    record Suggestion(long activityId, String title, String category, String location,
                      LocalDateTime startTime, LocalDateTime endTime, int affinity) {}
    @Select("""
        SELECT a.id,a.title,a.category,a.location,a.start_time,a.end_time,
          (SELECT COUNT(*) FROM favorite f JOIN activity hist ON hist.id=f.target_id
            WHERE f.user_id=#{uid} AND f.target_type='activity' AND hist.category=a.category)
          + (SELECT COUNT(*) FROM activity_member m JOIN activity hist ON hist.id=m.activity_id
            WHERE m.user_id=#{uid} AND m.status=1 AND hist.category=a.category) affinity
        FROM activity a WHERE a.audit_status=1 AND a.status=0 AND a.user_id<>#{uid}
          AND a.start_time>=#{now} AND a.start_time<#{end} AND a.end_time>a.start_time
          AND (a.signup_deadline IS NULL OR a.signup_deadline>#{now})
          AND NOT EXISTS(SELECT 1 FROM activity_member m WHERE m.user_id=#{uid} AND m.activity_id=a.id)
          AND (COALESCE(a.max_members,0)=0 OR a.max_members >
              (SELECT COUNT(*) FROM activity_member m WHERE m.activity_id=a.id AND m.status IN (0,1))
            + (SELECT COUNT(*) FROM activity_waitlist w WHERE w.activity_id=a.id AND w.state='OFFERED' AND w.offer_until>#{now}))
        ORDER BY affinity DESC,a.start_time,a.id LIMIT 100
        """)
    List<Suggestion> suggested(@Param("uid") long uid,@Param("now") LocalDateTime now,@Param("end") LocalDateTime end);
}
