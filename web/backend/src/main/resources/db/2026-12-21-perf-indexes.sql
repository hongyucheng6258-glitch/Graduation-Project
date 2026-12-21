-- 性能优化：按实际查询路径补齐组合/覆盖索引（MySQL 8.0）
-- 1) 管理端近 30 天活跃统计：各业务表按 create_time 范围扫描并取 user_id，建覆盖索引避免回表
-- 2) 公开列表/通知/日程/私信会话：按高频过滤 + 排序字段补齐索引，消除 filesort 与全表扫描
-- 所有索引均由 EXPLAIN 对照服务层查询构造，幂等性由 campus_schema_migration 保证只执行一次

-- 用户表：按注册时间统计、最近登录活跃统计
ALTER TABLE `user`
    ADD INDEX `idx_user_create_time` (`create_time`),
    ADD INDEX `idx_user_last_login_time` (`last_login_time`);

-- AI 调用日志：活跃口径 UNION 子查询覆盖扫描
ALTER TABLE `ai_call_log`
    ADD INDEX `idx_ai_call_time_user` (`create_time`, `user_id`);

-- 闲置：公开列表/审核列表 + 活跃统计覆盖索引
ALTER TABLE `idle_item`
    ADD INDEX `idx_idle_time_user` (`create_time`, `user_id`);

-- 活动：活跃统计覆盖索引
ALTER TABLE `activity`
    ADD INDEX `idx_activity_time_user` (`create_time`, `user_id`);

-- 活动报名：我的报名/校园日程按 user_id 过滤；容量统计按 activity_id + status
ALTER TABLE `activity_member`
    ADD INDEX `idx_activity_member_user` (`user_id`, `status`, `create_time`),
    ADD INDEX `idx_activity_member_capacity` (`activity_id`, `status`);

-- 失物招领：公开列表按 audit_status + status 过滤；活跃统计覆盖索引
ALTER TABLE `lost_found`
    ADD INDEX `idx_lost_audit_status` (`audit_status`, `status`),
    ADD INDEX `idx_lost_time_user` (`create_time`, `user_id`);

-- 动态：活跃统计覆盖索引
ALTER TABLE `post`
    ADD INDEX `idx_post_time_user` (`create_time`, `user_id`);

-- 学习搭子：我的发布按 user_id；活跃统计覆盖索引
ALTER TABLE `study_partner`
    ADD INDEX `idx_partner_user` (`user_id`, `id`),
    ADD INDEX `idx_partner_time_user` (`create_time`, `user_id`);

-- 公告：公开列表 status + publish_time 排序
ALTER TABLE `notice`
    ADD INDEX `idx_notice_status_publish` (`status`, `publish_time`);

-- 消息：我的消息按 user_id 过滤并按 id 倒序分页
ALTER TABLE `message`
    ADD INDEX `idx_message_user_id` (`user_id`, `id`);
