package com.campus.platform.module.report.vo;

import com.campus.platform.module.report.entity.Report;

import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 管理端举报列表 VO：在举报实体上补"举报人昵称"与"被举报对象摘要"，
 * 运营不必再对着 #368 这样的裸 ID 猜对象是什么。
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class ReportVO extends Report {

    /** 举报人昵称（缺失时回退学号） */
    private String reporterName;

    /** 被举报对象摘要（标题或正文前 40 字，缺失时为空） */
    private String targetTitle;
}
