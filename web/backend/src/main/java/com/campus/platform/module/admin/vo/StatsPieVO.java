package com.campus.platform.module.admin.vo;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/** 看板饼图：失物状态分布与举报类型分布。 */
@Data
public class StatsPieVO {
    private List<StatsChartItemVO> lostStatus = new ArrayList<>();
    private List<StatsChartItemVO> reportTypes = new ArrayList<>();
}
