package com.campus.platform.module.activity.converter;

import com.campus.platform.module.activity.dto.ActivityPublishDTO;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.entity.ActivityMember;
import com.campus.platform.module.activity.vo.ActivityDetailVO;
import com.campus.platform.module.activity.vo.ActivityVO;
import com.campus.platform.module.activity.vo.MemberVO;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * 活动模块对象转换（MapStruct 编译期生成实现，替代 BeanUtil 运行时反射拷贝）。
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface ActivityConverter {

    ActivityConverter INSTANCE = Mappers.getMapper(ActivityConverter.class);

    /**
     * 发布 DTO → 活动实体。
     * DTO 中 images 为 List<String>，实体中为 JSON 字符串，需业务层序列化后写入，故忽略。
     */
    @Mapping(target = "images", ignore = true)
    Activity toEntity(ActivityPublishDTO dto);

    /** 活动实体 → 活动 VO（imageList / 发布者信息 / 人数统计与展示状态由业务层填充） */
    ActivityVO toVO(Activity activity);

    /** 活动 VO → 活动详情 VO（是否本人、我的报名状态、签到状态由业务层填充） */
    ActivityDetailVO toDetailVO(ActivityVO vo);

    /** 报名成员 → 成员 VO（昵称 / 头像 / 学号 / 签到状态 / 活动标题由业务层填充） */
    MemberVO toMemberVO(ActivityMember member);
}