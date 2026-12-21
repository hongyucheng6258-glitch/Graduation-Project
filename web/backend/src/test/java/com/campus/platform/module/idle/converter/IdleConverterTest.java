package com.campus.platform.module.idle.converter;

import com.campus.platform.module.idle.entity.IdleAppointment;
import com.campus.platform.module.idle.entity.IdleItem;
import com.campus.platform.module.idle.vo.AppointmentVO;
import com.campus.platform.module.idle.vo.IdleDetailVO;
import com.campus.platform.module.idle.vo.IdleItemVO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("IdleConverter 闲置对象转换")
class IdleConverterTest {

    private final IdleConverter converter = IdleConverter.INSTANCE;

    @Test
    @DisplayName("闲置物品实体应映射到物品 VO，扩展字段为空待业务层填充")
    void toItemVO_shouldCopyInheritedFields() {
        LocalDateTime create = LocalDateTime.of(2026, 2, 1, 12, 0);
        IdleItem item = new IdleItem();
        item.setId(1L);
        item.setUserId(2L);
        item.setTitle("二手台灯");
        item.setDescription("九成新");
        item.setImages("[\"/lamp.png\"]");
        item.setExpectItem("一本书");
        item.setCategory("生活用品");
        item.setAuditStatus(1);
        item.setAuditReason(null);
        item.setAiRiskLevel(0);
        item.setStatus(0);
        item.setViewCount(15);
        item.setCreateTime(create);
        item.setUpdateTime(create.plusDays(1));

        IdleItemVO vo = converter.toItemVO(item);

        assertThat(vo.getId()).isEqualTo(1L);
        assertThat(vo.getUserId()).isEqualTo(2L);
        assertThat(vo.getTitle()).isEqualTo("二手台灯");
        assertThat(vo.getDescription()).isEqualTo("九成新");
        assertThat(vo.getImages()).isEqualTo("[\"/lamp.png\"]");
        assertThat(vo.getExpectItem()).isEqualTo("一本书");
        assertThat(vo.getCategory()).isEqualTo("生活用品");
        assertThat(vo.getAuditStatus()).isEqualTo(1);
        assertThat(vo.getAiRiskLevel()).isZero();
        assertThat(vo.getStatus()).isZero();
        assertThat(vo.getViewCount()).isEqualTo(15);
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getUpdateTime()).isEqualTo(create.plusDays(1));
        assertThat(vo.getImageList()).isNull();
        assertThat(vo.getPublisherNickname()).isNull();
        assertThat(vo.getPublisherAvatar()).isNull();
    }

    @Test
    @DisplayName("物品 VO 应映射到详情 VO，详情扩展字段为空待业务层填充")
    void toDetailVO_shouldCopyVOFields() {
        IdleItemVO vo = new IdleItemVO();
        vo.setId(3L);
        vo.setTitle("自行车");
        vo.setImageList(List.of("/bike.png"));
        vo.setPublisherNickname("小红");
        vo.setPublisherAvatar("/avatar.png");

        IdleDetailVO detail = converter.toDetailVO(vo);

        assertThat(detail.getId()).isEqualTo(3L);
        assertThat(detail.getTitle()).isEqualTo("自行车");
        assertThat(detail.getImageList()).containsExactly("/bike.png");
        assertThat(detail.getPublisherNickname()).isEqualTo("小红");
        assertThat(detail.getPublisherAvatar()).isEqualTo("/avatar.png");
        assertThat(detail.getIsOwner()).isNull();
        assertThat(detail.getMyAppointmentId()).isNull();
        assertThat(detail.getPendingAppointment()).isNull();
        assertThat(detail.getSellerAvgScore()).isNull();
    }

    @Test
    @DisplayName("预约实体应映射到预约 VO，物品与用户信息待业务层填充")
    void toAppointmentVO_shouldCopyAppointmentFields() {
        LocalDateTime create = LocalDateTime.of(2026, 2, 2, 8, 30);
        IdleAppointment appointment = new IdleAppointment();
        appointment.setId(9L);
        appointment.setItemId(1L);
        appointment.setBuyerId(2L);
        appointment.setSellerId(3L);
        appointment.setMessage("明天下午方便吗");
        appointment.setStatus(1);
        appointment.setCreateTime(create);
        appointment.setUpdateTime(create.plusHours(2));

        AppointmentVO vo = converter.toAppointmentVO(appointment);

        assertThat(vo.getId()).isEqualTo(9L);
        assertThat(vo.getItemId()).isEqualTo(1L);
        assertThat(vo.getBuyerId()).isEqualTo(2L);
        assertThat(vo.getSellerId()).isEqualTo(3L);
        assertThat(vo.getMessage()).isEqualTo("明天下午方便吗");
        assertThat(vo.getStatus()).isEqualTo(1);
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getUpdateTime()).isEqualTo(create.plusHours(2));
        assertThat(vo.getItemTitle()).isNull();
        assertThat(vo.getBuyerNickname()).isNull();
        assertThat(vo.getReviewed()).isNull();
    }
}