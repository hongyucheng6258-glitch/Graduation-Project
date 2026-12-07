-- 校园向导 FAQ：MySQL 为事实源，向量由后端写入 Qdrant 独立集合。
CREATE TABLE IF NOT EXISTS ai_faq (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    question VARCHAR(200) NOT NULL COMMENT '标准问题',
    similar_questions TEXT DEFAULT NULL COMMENT '相似问法，每行一条',
    answer TEXT NOT NULL COMMENT '标准答案',
    category VARCHAR(32) NOT NULL DEFAULT '通用' COMMENT '分类',
    enabled TINYINT NOT NULL DEFAULT 1 COMMENT '1启用 0停用',
    index_state VARCHAR(16) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING/INDEXING/READY/FAILED',
    index_error VARCHAR(200) DEFAULT NULL COMMENT '索引失败原因',
    index_attempts INT NOT NULL DEFAULT 0 COMMENT '索引尝试次数',
    vector_version CHAR(36) DEFAULT NULL COMMENT '当前生效的向量版本',
    hit_count INT NOT NULL DEFAULT 0 COMMENT '命中次数',
    last_hit_at DATETIME DEFAULT NULL COMMENT '最近命中时间',
    created_by BIGINT DEFAULT NULL COMMENT '创建管理员',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_ai_faq_poll (index_state, enabled),
    KEY idx_ai_faq_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='校园向导 FAQ 标准问答';
