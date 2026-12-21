package com.campus.platform.module.lostfound.converter;

import com.campus.platform.module.lostfound.dto.LostFoundPublishDTO;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.lostfound.entity.LostFoundClaim;
import com.campus.platform.module.lostfound.vo.ClaimVO;
import com.campus.platform.module.lostfound.vo.LostFoundVO;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.factory.Mappers;

/**
 * 失物招领模块对象转换（MapStruct 编译期生成实现，替代 BeanUtil 运行时反射拷贝）。
 */
@Mapper(unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface LostFoundConverter {

    LostFoundConverter INSTANCE = Mappers.getMapper(LostFoundConverter.class);

    /**
     * 发布 DTO → 失物招领实体。
     * DTO 中 images 为 List<String>，实体中为 JSON 字符串，需业务层序列化后写入，故忽略。
     */
    @Mapping(target = "images", ignore = true)
    LostFound toEntity(LostFoundPublishDTO dto);

    /** 失物招领实体 → VO（imageList / 发布者昵称头像 / 是否本人由业务层填充） */
    LostFoundVO toVO(LostFound lostFound);

    /** 认领申请实体 → 认领申请 VO（申请人昵称头像由业务层填充） */
    ClaimVO toClaimVO(LostFoundClaim claim);
}