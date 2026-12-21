package com.campus.platform.module.report.mapper;

import com.campus.platform.module.report.entity.Report;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * Report Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 */
@Mapper
public interface ReportMapper extends BaseMapper<Report> {
    @org.apache.ibatis.annotations.Select("SELECT * FROM report WHERE id=#{id} FOR UPDATE")
    Report lockById(@org.apache.ibatis.annotations.Param("id") Long id);

    /** 按举报类型聚合计数，避免看板饼图把整张举报表加载进内存 */
    @org.apache.ibatis.annotations.Select("SELECT reason_type AS reasonType, COUNT(*) AS total FROM report GROUP BY reason_type")
    java.util.List<java.util.Map<String, Object>> countByReasonType();
}
