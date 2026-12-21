package com.campus.platform.module.activity.converter;

import com.campus.platform.module.activity.dto.ActivityPublishDTO;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.entity.ActivityMember;
import com.campus.platform.module.activity.vo.ActivityDetailVO;
import com.campus.platform.module.activity.vo.ActivityVO;
import com.campus.platform.module.activity.vo.MemberVO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("ActivityConverter 活动对象转换")
class ActivityConverterTest {

    private final ActivityConverter converter = ActivityConverter.INSTANCE;

    @Test
    @DisplayName("发布 DTO 应映射到活动实体，images 留给业务层序列化")
    void toEntity_shouldMapFieldsExceptImages() {
        LocalDateTime start = LocalDateTime.of(2026, 3, 1, 9, 0);
        LocalDateTime end = LocalDateTime.of(2026, 3, 1, 18, 0);
        LocalDateTime deadline = LocalDateTime.of(2026, 2, 28, 23, 59);
        ActivityPublishDTO dto = new ActivityPublishDTO();
        dto.setTitle("校园编程马拉松");
        dto.setDescription("组队完成一个小项目");
        dto.setImages(List.of("/a.png", "/b.png"));
        dto.setCategory("科技");
        dto.setLocation("图书馆报告厅");
        dto.setStartTime(start);
        dto.setEndTime(end);
        dto.setSignupDeadline(deadline);
        dto.setMaxMembers(30);

        Activity entity = converter.toEntity(dto);

        assertThat(entity.getTitle()).isEqualTo("校园编程马拉松");
        assertThat(entity.getDescription()).isEqualTo("组队完成一个小项目");
        assertThat(entity.getCategory()).isEqualTo("科技");
        assertThat(entity.getLocation()).isEqualTo("图书馆报告厅");
        assertThat(entity.getStartTime()).isEqualTo(start);
        assertThat(entity.getEndTime()).isEqualTo(end);
        assertThat(entity.getSignupDeadline()).isEqualTo(deadline);
        assertThat(entity.getMaxMembers()).isEqualTo(30);
        // images 为 List 与实体 JSON 字符串类型不同，交给业务层 ImageListJson.toJson 写入
        assertThat(entity.getImages()).isNull();
        assertThat(entity.getAuditStatus()).isNull();
    }

    @Test
    @DisplayName("活动实体应映射到活动 VO，扩展字段为空待业务层填充")
    void toVO_shouldCopyInheritedFields() {
        LocalDateTime start = LocalDateTime.of(2026, 5, 1, 14, 0);
        Activity activity = new Activity();
        activity.setId(11L);
        activity.setUserId(22L);
        activity.setTitle("社团招新");
        activity.setDescription("线下摊位");
        activity.setImages("[\"/x.png\"]");
        activity.setCategory("社团");
        activity.setLocation("风雨操场");
        activity.setStartTime(start);
        activity.setEndTime(start.plusHours(3));
        activity.setSignupDeadline(start.minusDays(1));
        activity.setMaxMembers(100);
        activity.setAuditStatus(1);
        activity.setStatus(0);
        activity.setCreateTime(start.minusDays(2));

        ActivityVO vo = converter.toVO(activity);

        assertThat(vo.getId()).isEqualTo(11L);
        assertThat(vo.getUserId()).isEqualTo(22L);
        assertThat(vo.getTitle()).isEqualTo("社团招新");
        assertThat(vo.getDescription()).isEqualTo("线下摊位");
        assertThat(vo.getImages()).isEqualTo("[\"/x.png\"]");
        assertThat(vo.getCategory()).isEqualTo("社团");
        assertThat(vo.getLocation()).isEqualTo("风雨操场");
        assertThat(vo.getStartTime()).isEqualTo(start);
        assertThat(vo.getEndTime()).isEqualTo(start.plusHours(3));
        assertThat(vo.getSignupDeadline()).isEqualTo(start.minusDays(1));
        assertThat(vo.getMaxMembers()).isEqualTo(100);
        assertThat(vo.getAuditStatus()).isEqualTo(1);
        assertThat(vo.getStatus()).isZero();
        assertThat(vo.getCreateTime()).isEqualTo(start.minusDays(2));
        assertThat(vo.getImageList()).isNull();
        assertThat(vo.getPublisherNickname()).isNull();
        assertThat(vo.getDisplayStatus()).isNull();
    }

    @Test
    @DisplayName("活动 VO 应映射到详情 VO，详情扩展字段为空待业务层填充")
    void toDetailVO_shouldCopyVOFields() {
        ActivityVO vo = new ActivityVO();
        vo.setId(5L);
        vo.setTitle("篮球赛");
        vo.setImageList(List.of("/1.png"));
        vo.setPublisherNickname("小明");
        vo.setMemberCount(8L);

        ActivityDetailVO detail = converter.toDetailVO(vo);

        assertThat(detail.getId()).isEqualTo(5L);
        assertThat(detail.getTitle()).isEqualTo("篮球赛");
        assertThat(detail.getImageList()).containsExactly("/1.png");
        assertThat(detail.getPublisherNickname()).isEqualTo("小明");
        assertThat(detail.getMemberCount()).isEqualTo(8L);
        assertThat(detail.getIsOwner()).isNull();
        assertThat(detail.getMySignupStatus()).isNull();
        assertThat(detail.getSignedIn()).isNull();
    }

    @Test
    @DisplayName("报名成员应映射到成员 VO，用户信息与签到状态待业务层填充")
    void toMemberVO_shouldCopyMemberFields() {
        LocalDateTime create = LocalDateTime.of(2026, 4, 2, 10, 30);
        ActivityMember member = new ActivityMember();
        member.setId(7L);
        member.setActivityId(3L);
        member.setUserId(9L);
        member.setRemark("想参加");
        member.setStatus(1);
        member.setCreateTime(create);

        MemberVO vo = converter.toMemberVO(member);

        assertThat(vo.getId()).isEqualTo(7L);
        assertThat(vo.getActivityId()).isEqualTo(3L);
        assertThat(vo.getUserId()).isEqualTo(9L);
        assertThat(vo.getRemark()).isEqualTo("想参加");
        assertThat(vo.getStatus()).isEqualTo(1);
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getNickname()).isNull();
        assertThat(vo.getSignedIn()).isNull();
    }
}