package com.campus.platform.module.ai.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 校园向导 FAQ 标准问答。MySQL 为事实源，向量索引状态记录在此表。
 */
@Data
@TableName("ai_faq")
public class Faq {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 标准问题 */
    private String question;

    /** 相似问法，每行一条 */
    private String similarQuestions;

    /** 标准答案 */
    private String answer;

    private String category;

    /** 1 启用，0 停用 */
    private Integer enabled;

    /** PENDING / INDEXING / READY / FAILED */
    private String indexState;

    private String indexError;

    private Integer indexAttempts;

    /** 当前生效的向量版本，用于淘汰旧向量 */
    private String vectorVersion;

    private Integer hitCount;

    private LocalDateTime lastHitAt;

    private Long createdBy;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
