package com.campus.platform.module.admin.vo;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/** 看板近 30 天趋势：日期、每日活跃、累计用户、AI 调用数。 */
@Data
public class StatsTrendVO {
    private List<String> dates = new ArrayList<>();
    private List<Long> dailyActiveUsers = new ArrayList<>();
    private List<Long> userGrowth = new ArrayList<>();
    private List<Long> aiCalls = new ArrayList<>();
}
