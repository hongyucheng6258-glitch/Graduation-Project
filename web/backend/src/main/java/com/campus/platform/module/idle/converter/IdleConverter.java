package com.campus.platform.module.idle.converter;

import com.campus.platform.module.idle.entity.IdleAppointment;
import com.campus.platform.module.idle.entity.IdleItem;
import com.campus.platform.module.idle.vo.AppointmentVO;
import com.campus.platform.module.idle.vo.IdleDetailVO;
import com.campus.platform.module.idle.vo.IdleItemVO;
import org.mapstruct.Mapper;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * 闲置模块对象转换（MapStruct 编译期生成实现，替代 BeanUtil 运行时反射拷贝）。
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface IdleConverter {

    IdleConverter INSTANCE = Mappers.getMapper(IdleConverter.class);

    /** 闲置物品实体 → 物品 VO（imageList / 发布者昵称头像由业务层填充） */
    IdleItemVO toItemVO(IdleItem item);

    /** 物品 VO → 物品详情 VO（是否本人、预约与评价相关字段由业务层填充） */
    IdleDetailVO toDetailVO(IdleItemVO vo);

    /** 预约实体 → 预约 VO（物品标题图片、买卖双方昵称、是否已评价由业务层填充） */
    AppointmentVO toAppointmentVO(IdleAppointment appointment);
}