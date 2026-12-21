-- 性能优化：按实际查询路径补齐组合/覆盖索引（MySQL 8.0）
-- 1) 管理端近 30 天活跃统计：各业务表按 create_time 范围扫描并取 user_id，建覆盖索引避免回表
-- 2) 公开列表/通知/日程/私信会话：按高频过滤 + 排序字段补齐索引，消除 filesort 与全表扫描
-- 幂等：MySQL 8 不支持 ADD INDEX IF NOT EXISTS，这里先查 information_schema.statistics 再动态执行，可安全重复运行。

-- user.idx_user_create_time
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'user' AND index_name = 'idx_user_create_time');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `user` ADD INDEX `idx_user_create_time` (`create_time`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- user.idx_user_last_login_time
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'user' AND index_name = 'idx_user_last_login_time');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `user` ADD INDEX `idx_user_last_login_time` (`last_login_time`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- ai_call_log.idx_ai_call_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'ai_call_log' AND index_name = 'idx_ai_call_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'ai_call_log');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `ai_call_log` ADD INDEX `idx_ai_call_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- idle_item.idx_idle_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'idle_item' AND index_name = 'idx_idle_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'idle_item');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `idle_item` ADD INDEX `idx_idle_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- activity.idx_activity_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'activity' AND index_name = 'idx_activity_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'activity');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `activity` ADD INDEX `idx_activity_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- activity_member.idx_activity_member_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'activity_member' AND index_name = 'idx_activity_member_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'activity_member');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `activity_member` ADD INDEX `idx_activity_member_user` (`user_id`, `status`, `create_time`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- activity_member.idx_activity_member_capacity
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'activity_member' AND index_name = 'idx_activity_member_capacity');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'activity_member');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `activity_member` ADD INDEX `idx_activity_member_capacity` (`activity_id`, `status`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- lost_found.idx_lost_audit_status
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'lost_found' AND index_name = 'idx_lost_audit_status');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'lost_found');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `lost_found` ADD INDEX `idx_lost_audit_status` (`audit_status`, `status`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- lost_found.idx_lost_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'lost_found' AND index_name = 'idx_lost_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'lost_found');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `lost_found` ADD INDEX `idx_lost_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- post.idx_post_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'post' AND index_name = 'idx_post_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'post');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `post` ADD INDEX `idx_post_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- study_partner.idx_partner_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'study_partner' AND index_name = 'idx_partner_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'study_partner');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `study_partner` ADD INDEX `idx_partner_user` (`user_id`, `id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- study_partner.idx_partner_time_user
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'study_partner' AND index_name = 'idx_partner_time_user');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'study_partner');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `study_partner` ADD INDEX `idx_partner_time_user` (`create_time`, `user_id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- notice.idx_notice_status_publish
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'notice' AND index_name = 'idx_notice_status_publish');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'notice');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `notice` ADD INDEX `idx_notice_status_publish` (`status`, `publish_time`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;

-- message.idx_message_user_id
SET @campus_exists = (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'message' AND index_name = 'idx_message_user_id');
SET @campus_table = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'message');
SET @campus_ddl = IF(@campus_exists = 0 AND @campus_table = 1, 'ALTER TABLE `message` ADD INDEX `idx_message_user_id` (`user_id`, `id`)', 'DO 0');
PREPARE campus_stmt FROM @campus_ddl;
EXECUTE campus_stmt;
DEALLOCATE PREPARE campus_stmt;
