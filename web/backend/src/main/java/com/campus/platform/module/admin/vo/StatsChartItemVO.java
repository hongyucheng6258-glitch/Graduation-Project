package com.campus.platform.module.admin.vo;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 看板柱状图/饼图单项：{name, value}。 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class StatsChartItemVO {
    private String name;
    private Long value;
}
