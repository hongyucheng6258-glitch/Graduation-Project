-- Snapshot of the initial defaults for empty Flyway installations.
INSERT INTO `ai_config` (`config_key`, `config_value`, `description`) VALUES
('base_url', 'https://api.deepseek.com', '模型服务地址（OpenAI兼容）'),
('api_key', '', 'DeepSeek API Key，为空则用application.yml占位'),
('model_name', 'deepseek-chat', '模型名称'),
('temperature', '0.7', '采样温度'),
('max_tokens', '2048', '最大输出token'),
('timeout_ms', '60000', '调用超时毫秒'),
('retry_times', '2', '失败重试次数'),
('rate_limit_per_day', '50', '每用户每日AI调用上限'),
('audit_enabled', 'false', '是否启用大模型内容审核；关闭时使用本地规则分级')
ON DUPLICATE KEY UPDATE `config_key` = VALUES(`config_key`);

INSERT INTO `prompt_template` (`scene`, `name`, `content`) VALUES
('chat', '默认答疑模板', '你是一名耐心的大学课程辅导老师，请用清晰、分步骤的方式解答学生的问题，必要时给出示例。\n\n学生问题：{question}'),
('code_fix', '代码纠错模板', '你是一名资深程序员，请检查以下{language}代码中的错误，输出Markdown格式：\n1. 【错误定位】指出行号与错误原因\n2. 【修复建议】给出修改方法\n3. 【修复后代码】用代码块给出完整修正代码\n\n待检查代码：\n```{language}\n{code}\n```'),
('pdf', 'PDF问答模板', '你正在基于一份课件文档回答学生问题。以下是文档相关内容片段：\n\n{context}\n\n请严格基于上述文档内容回答问题，文档未涉及的内容请说明"文档中未提及"。\n\n问题：{question}'),
('outline', '复习提纲模板', '请为「{subject}」学科中「{topic}」这一主题生成一份结构化复习提纲，要求：层级化要点（最多三级）、每个要点附一句话说明、结尾给出3个自测问题。输出Markdown格式。'),
('quiz', '智能习题模板', '基于以下这道错题，请生成3道同类型、同难度的新习题，每道题给出标准答案与详细解析。输出Markdown格式。\n\n学科：{subject}\n错题：{question}\n正确答案：{answer}'),
('wrong_analyze', '错题智能整理模板', '你是一名资深学科老师。请分析以下错题，只输出一个 JSON 对象（不要输出任何其他文字或代码块标记），字段如下：\n{\n  "questionType": "题型，如：选择/填空/简答/计算/编程",\n  "subject": "推测的学科，如：Java/高等数学/数据结构",\n  "chapter": "所属章节",\n  "difficulty": "难度：易/中/难",\n  "knowledgePoints": "知识点数组，如：[\\"多线程\\",\\"锁\\"]",\n  "errorReason": "错因：概念不清/公式记错/审题错误/计算错误/粗心大意/不会解题/知识点混淆/其他",\n  "summary": "不超过50字的本题知识点摘要"\n}\n\n学科（已知）：{subject}\n题目：{question_text}\n我的答案：{my_answer}\n正确答案：{correct_answer}\n解析：{analysis}'),
('wrong_explain', '错题讲解模板', '你是一名耐心的学科辅导老师。请针对学生做错的这道题，输出 Markdown 格式的讲解：\n1. 【错误分析】指出学生的答案错在哪里、为什么错\n2. 【知识点讲解】讲解本题涉及的核心知识点，分步骤说明\n3. 【正确思路】给出正确的解题思路与答案\n4. 【易错提醒】一句话总结以后再遇到这类题要注意什么\n\n学科：{subject}\n题目：{question_text}\n我的答案：{my_answer}\n正确答案：{correct_answer}\n解析：{analysis}\n错因：{error_reason}'),
('review_plan', '复习计划模板', '你是一名学习规划师。请根据学生错题本中的待复习题目，生成一份今天的复习计划，输出 Markdown：\n1. 【今日复习清单】按优先级列出待复习题目及理由\n2. 【推荐复习顺序】说明先复习什么、后复习什么\n3. 【复习方法建议】针对不同错因给出对应复习方法\n4. 【自测问题】2-3 个检验掌握程度的问题\n\n学科筛选：{subject}\n待复习题目列表：\n{question_list}'),
('content_audit', '校园内容AI审核', '你是校园平台内容安全审核员。判断违法、诈骗、广告引流、危险交易、隐私泄露风险。只返回JSON，level只能是LOW、MEDIUM、HIGH；不确定时返回MEDIUM；不得回显完整联系方式。\n\n{question}')
ON DUPLICATE KEY UPDATE `id` = `id`;

INSERT INTO `draw_game_word` (`word`, `category`, `active`) VALUES
('梧桐树','校园生活',1),('图书馆','校园生活',1),('宿舍楼','校园生活',1),('食堂','校园生活',1),
('校园卡','校园生活',1),('操场','校园生活',1),('课桌','校园生活',1),('黑板','校园生活',1),
('书包','学习用品',1),('铅笔','学习用品',1),('橡皮','学习用品',1),('笔记本','学习用品',1),
('显微镜','学习用品',1),('地球仪','学习用品',1),('毕业帽','学习用品',1),('眼镜','生活用品',1),
('雨伞','生活用品',1),('闹钟','生活用品',1),('自行车','生活用品',1),('耳机','生活用品',1),
('咖啡','食物饮品',1),('包子','食物饮品',1),('奶茶','食物饮品',1),('西瓜','食物饮品',1),
('饺子','食物饮品',1),('蛋糕','食物饮品',1),('风筝','运动休闲',1),('篮球','运动休闲',1),
('足球','运动休闲',1),('羽毛球','运动休闲',1),('滑板','运动休闲',1),('游泳圈','运动休闲',1),
('小猫','动物植物',1),('小狗','动物植物',1),('兔子','动物植物',1),('金鱼','动物植物',1),
('企鹅','动物植物',1),('长颈鹿','动物植物',1),('向日葵','动物植物',1),('樱花','动物植物',1),
('机器人','想象世界',1),('火箭','想象世界',1),('宇航员','想象世界',1),('魔法棒','想象世界',1),
('彩虹','自然现象',1),('月亮','自然现象',1),('雪人','自然现象',1),('龙卷风','自然现象',1)
ON DUPLICATE KEY UPDATE `category` = VALUES(`category`), `active` = VALUES(`active`);

INSERT IGNORE INTO `system_config` (`config_key`, `config_value`, `value_type`, `description`, `category`, `sort`) VALUES
-- 站点基础
('site_name', 'AI校园综合服务平台', 'string', '系统名称', 'site', 1),
('site_slogan', '智慧校园，一站式服务', 'string', '系统标语/副标题', 'site', 2),
('maintenance_mode', 'false', 'bool', '维护模式开关（开启后学生端仅展示维护提示）', 'basic', 10),
('register_enabled', 'true', 'bool', '是否开放学生注册', 'basic', 11),
('post_publish_enabled', 'true', 'bool', '是否允许学生发布动态', 'basic', 12),
('idle_publish_enabled', 'true', 'bool', '是否允许发布闲置物品', 'basic', 13),
('activity_publish_enabled', 'true', 'bool', '是否允许发布活动', 'basic', 14),
-- 内容审核
('audit_high_risk_words', '转账,押金,银行卡,刷单,兼职返利,加微信,二维码,代充,账号交易', 'list', '内容审核高风险词（逗号分隔，命中即拦截）', 'audit', 1),
('audit_medium_risk_words', '悬赏,收费,校外,联系我,手机号,群聊,购买', 'list', '内容审核中风险词（逗号分隔，命中转人工）', 'audit', 2),
('ai_audit_enabled', 'false', 'bool', '是否启用大模型内容审核（关闭时仅用本地规则）', 'audit', 3),
-- 聊天/私信限流
('chat_rate_per_sec', '5', 'int', '私信每秒发送上限', 'chat', 1),
('chat_rate_per_min', '100', 'int', '私信每分钟发送上限', 'chat', 2),
('chat_message_max_length', '2000', 'int', '单条私信最大字符数', 'chat', 3),
-- 上传
('upload_max_size_mb', '20', 'int', '单文件最大上传大小(MB)', 'upload', 1),
('upload_image_max_count', '9', 'int', '单次最多上传图片数量', 'upload', 2),
-- 安全
('user_default_status', '0', 'int', '新用户默认状态（0正常 1禁用）', 'security', 1),
('login_fail_lock_threshold', '5', 'int', '连续登录失败锁定阈值（0=不锁定）', 'security', 2);
