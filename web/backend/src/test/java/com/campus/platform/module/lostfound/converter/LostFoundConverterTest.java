package com.campus.platform.module.lostfound.converter;

import com.campus.platform.module.lostfound.dto.LostFoundPublishDTO;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.lostfound.entity.LostFoundClaim;
import com.campus.platform.module.lostfound.vo.ClaimVO;
import com.campus.platform.module.lostfound.vo.LostFoundVO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("LostFoundConverter 失物招领对象转换")
class LostFoundConverterTest {

    private final LostFoundConverter converter = LostFoundConverter.INSTANCE;

    @Test
    @DisplayName("发布 DTO 应映射到失物招领实体，images 留给业务层序列化")
    void toEntity_shouldMapFieldsExceptImages() {
        LocalDateTime happen = LocalDateTime.of(2026, 3, 8, 15, 20);
        LostFoundPublishDTO dto = new LostFoundPublishDTO();
        dto.setType(1);
        dto.setTitle("捡到校园卡");
        dto.setDescription("在二食堂门口捡到");
        dto.setImages(List.of("/card1.png", "/card2.png"));
        dto.setLocation("二食堂");
        dto.setHappenTime(happen);
        dto.setContact("微信 abc123");

        LostFound entity = converter.toEntity(dto);

        assertThat(entity.getType()).isEqualTo(1);
        assertThat(entity.getTitle()).isEqualTo("捡到校园卡");
        assertThat(entity.getDescription()).isEqualTo("在二食堂门口捡到");
        assertThat(entity.getLocation()).isEqualTo("二食堂");
        assertThat(entity.getHappenTime()).isEqualTo(happen);
        assertThat(entity.getContact()).isEqualTo("微信 abc123");
        // images 为 List 与实体 JSON 字符串类型不同，交给业务层 ImageListJson.toJson 写入
        assertThat(entity.getImages()).isNull();
        assertThat(entity.getAuditStatus()).isNull();
        assertThat(entity.getStatus()).isNull();
    }

    @Test
    @DisplayName("失物招领实体应映射到 VO，扩展字段为空待业务层填充")
    void toVO_shouldCopyInheritedFields() {
        LocalDateTime create = LocalDateTime.of(2026, 3, 8, 16, 0);
        LostFound lf = new LostFound();
        lf.setId(4L);
        lf.setUserId(8L);
        lf.setType(0);
        lf.setTitle("丢失耳机");
        lf.setDescription("白色入耳式");
        lf.setImages("[\"/ear.png\"]");
        lf.setLocation("教学楼A");
        lf.setHappenTime(create.minusHours(2));
        lf.setContact("电话 13800000000");
        lf.setAuditStatus(1);
        lf.setAiRiskLevel(0);
        lf.setAuditSource("ai");
        lf.setStatus(0);
        lf.setCreateTime(create);

        LostFoundVO vo = converter.toVO(lf);

        assertThat(vo.getId()).isEqualTo(4L);
        assertThat(vo.getUserId()).isEqualTo(8L);
        assertThat(vo.getType()).isZero();
        assertThat(vo.getTitle()).isEqualTo("丢失耳机");
        assertThat(vo.getDescription()).isEqualTo("白色入耳式");
        assertThat(vo.getImages()).isEqualTo("[\"/ear.png\"]");
        assertThat(vo.getLocation()).isEqualTo("教学楼A");
        assertThat(vo.getHappenTime()).isEqualTo(create.minusHours(2));
        assertThat(vo.getContact()).isEqualTo("电话 13800000000");
        assertThat(vo.getAuditStatus()).isEqualTo(1);
        assertThat(vo.getStatus()).isZero();
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getImageList()).isNull();
        assertThat(vo.getPublisherNickname()).isNull();
        assertThat(vo.getIsOwner()).isNull();
    }

    @Test
    @DisplayName("认领申请实体应映射到认领 VO，申请人信息待业务层填充")
    void toClaimVO_shouldCopyClaimFields() {
        LocalDateTime create = LocalDateTime.of(2026, 3, 8, 17, 0);
        LostFoundClaim claim = new LostFoundClaim();
        claim.setId(15L);
        claim.setLostFoundId(4L);
        claim.setClaimUserId(9L);
        claim.setMessage("这是我的耳机");
        claim.setContact("QQ 123456");
        claim.setStatus(0);
        claim.setCreateTime(create);

        ClaimVO vo = converter.toClaimVO(claim);

        assertThat(vo.getId()).isEqualTo(15L);
        assertThat(vo.getLostFoundId()).isEqualTo(4L);
        assertThat(vo.getClaimUserId()).isEqualTo(9L);
        assertThat(vo.getMessage()).isEqualTo("这是我的耳机");
        assertThat(vo.getContact()).isEqualTo("QQ 123456");
        assertThat(vo.getStatus()).isZero();
        assertThat(vo.getCreateTime()).isEqualTo(create);
        assertThat(vo.getClaimNickname()).isNull();
        assertThat(vo.getClaimAvatar()).isNull();
    }
}