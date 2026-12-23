package com.campus.platform.module.ai.vo;

import lombok.Data;

/**
 * PDF 上传解析响应。
 */
@Data
public class PdfDocVO {

    private Long docId;

    private String fileName;

    private Integer pageCount;

    /** 0解析中 1成功 2失败 */
    private Integer status;
    private String state;
    private String error;
    private int attempts;

    public PdfDocVO(Long docId, String fileName, Integer pageCount, Integer status) {
        this.docId = docId;
        this.fileName = fileName;
        this.pageCount = pageCount;
        this.status = status;
        this.state = status == 1 ? "DONE" : status == 2 ? "FAILED" : "QUEUED";
    }
}
