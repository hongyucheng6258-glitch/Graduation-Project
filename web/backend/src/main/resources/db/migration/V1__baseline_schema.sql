
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `activity`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL COMMENT '发布者',
  `title` varchar(64) NOT NULL,
  `description` text,
  `images` mediumtext COMMENT '鍥剧墖 JSON 鏁扮粍锛坆ase64 data URI锛',
  `category` varchar(32) DEFAULT NULL,
  `location` varchar(128) DEFAULT NULL,
  `start_time` datetime DEFAULT NULL,
  `end_time` datetime DEFAULT NULL,
  `signup_deadline` datetime DEFAULT NULL COMMENT '报名截止',
  `max_members` int NOT NULL DEFAULT '0' COMMENT '人数上限，0不限',
  `audit_status` tinyint NOT NULL DEFAULT '0',
  `audit_reason` varchar(255) DEFAULT NULL,
  `ai_risk_level` tinyint DEFAULT NULL COMMENT '0低风险 1中风险 2高风险',
  `ai_audit_reason` varchar(500) DEFAULT NULL,
  `ai_audit_time` datetime DEFAULT NULL,
  `audit_source` varchar(16) NOT NULL DEFAULT 'manual',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0报名中 1已满 2已结束 3已下架',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `audit_revision` char(36) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_status` (`audit_status`,`status`),
  KEY `idx_user` (`user_id`),
  KEY `idx_activity_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='活动表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `activity_member`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_member` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activity_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `remark` varchar(255) DEFAULT NULL COMMENT '报名说明/组队信息',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0待审批 1已通过 2已拒绝',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_activity_user` (`activity_id`,`user_id`),
  KEY `idx_activity_member_user` (`user_id`,`status`,`create_time`),
  KEY `idx_activity_member_capacity` (`activity_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='活动报名表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `activity_reminder`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_reminder` (
  `member_id` bigint NOT NULL COMMENT '活动报名记录 ID',
  `start_time` datetime NOT NULL COMMENT '发送提醒时的活动开始时间',
  PRIMARY KEY (`member_id`,`start_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='活动开始前提醒去重记录';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `activity_signin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_signin` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activity_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `sign_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_activity_user` (`activity_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='活动签到表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `activity_waitlist`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_waitlist` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activity_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `state` varchar(16) NOT NULL,
  `queued_at` datetime NOT NULL,
  `offer_until` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_waitlist_activity_user` (`activity_id`,`user_id`),
  KEY `idx_waitlist_queue` (`activity_id`,`state`,`id`),
  KEY `idx_waitlist_user` (`user_id`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `username` varchar(32) NOT NULL COMMENT '登录名',
  `password` varchar(100) NOT NULL COMMENT 'BCrypt密码',
  `nickname` varchar(32) DEFAULT NULL,
  `avatar` mediumtext,
  `role` varchar(20) NOT NULL DEFAULT 'audit' COMMENT 'super/audit',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0正常 1禁用',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='管理员表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin_assistant_notice_draft`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_assistant_notice_draft` (
  `id` char(36) NOT NULL,
  `admin_id` bigint NOT NULL,
  `title` varchar(64) NOT NULL,
  `content` text NOT NULL,
  `expires_at` datetime NOT NULL,
  `notice_id` bigint DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_admin_notice_draft_owner` (`admin_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin_assistant_review`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_assistant_review` (
  `id` char(36) NOT NULL,
  `session_id` char(36) NOT NULL,
  `admin_id` bigint NOT NULL,
  `item_id` bigint NOT NULL,
  `item_title` varchar(64) NOT NULL,
  `item_excerpt` varchar(480) DEFAULT NULL,
  `item_version` char(64) NOT NULL,
  `decision` varchar(8) NOT NULL,
  `reason` varchar(255) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `applied_at` datetime(6) DEFAULT NULL,
  `audit_status` tinyint DEFAULT NULL,
  `item_kind` varchar(16) NOT NULL DEFAULT 'idle',
  PRIMARY KEY (`id`),
  KEY `idx_admin_assistant_review_session` (`admin_id`,`session_id`,`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin_assistant_session`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_assistant_session` (
  `id` char(36) NOT NULL,
  `admin_id` bigint NOT NULL,
  `title` varchar(64) NOT NULL,
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_admin_assistant_sessions` (`admin_id`,`updated_at`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin_assistant_turn`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_assistant_turn` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `session_id` char(36) NOT NULL,
  `body` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_admin_assistant_turns` (`session_id`,`id`),
  CONSTRAINT `fk_admin_assistant_session` FOREIGN KEY (`session_id`) REFERENCES `admin_assistant_session` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `admin_operation_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_operation_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `admin_id` bigint NOT NULL,
  `admin_username` varchar(64) NOT NULL,
  `module` varchar(32) NOT NULL,
  `action` varchar(32) NOT NULL,
  `target_type` varchar(32) DEFAULT NULL,
  `target_id` bigint DEFAULT NULL,
  `source` varchar(16) NOT NULL,
  `succeeded` tinyint(1) NOT NULL,
  `result_code` int NOT NULL,
  `duration_ms` bigint NOT NULL,
  `create_time` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_admin_op_target` (`target_id`,`module`,`id`),
  KEY `idx_admin_op_actor` (`admin_username`,`id`),
  KEY `idx_admin_op_time` (`create_time`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='管理端操作日志';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_action`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_action` (
  `id` char(36) NOT NULL,
  `user_id` bigint NOT NULL,
  `activity_id` bigint NOT NULL,
  `activity_title` varchar(64) NOT NULL,
  `remark` varchar(255) NOT NULL DEFAULT '',
  `state` varchar(16) NOT NULL DEFAULT 'PENDING',
  `expires_at` datetime NOT NULL,
  `confirmed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_action_user` (`user_id`,`created_at`),
  KEY `idx_agent_action_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_activity_draft`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_activity_draft` (
  `id` char(36) NOT NULL,
  `user_id` bigint NOT NULL,
  `title` varchar(64) NOT NULL,
  `description` text,
  `category` varchar(32) DEFAULT NULL,
  `location` varchar(128) DEFAULT NULL,
  `start_time` datetime DEFAULT NULL,
  `end_time` datetime DEFAULT NULL,
  `signup_deadline` datetime DEFAULT NULL,
  `max_members` int DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `activity_id` bigint DEFAULT NULL,
  `confirmation_hash` char(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_activity_draft_owner` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_campus_draft`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_campus_draft` (
  `id` char(36) NOT NULL,
  `user_id` bigint NOT NULL,
  `kind` varchar(16) NOT NULL,
  `form` json NOT NULL,
  `target_id` bigint DEFAULT NULL,
  `target_title` varchar(128) DEFAULT NULL,
  `submitted_id` bigint DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_agent_campus_draft_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_idle_appointment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_idle_appointment` (
  `id` char(36) NOT NULL,
  `user_id` bigint NOT NULL,
  `item_id` bigint NOT NULL,
  `item_title` varchar(64) NOT NULL,
  `remark` varchar(200) NOT NULL,
  `expires_at` datetime NOT NULL,
  `appointment_id` bigint DEFAULT NULL,
  `offer_version` char(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_agent_idle_appointment_owner` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_idle_draft`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_idle_draft` (
  `id` char(36) NOT NULL,
  `user_id` bigint NOT NULL,
  `title` varchar(64) NOT NULL,
  `description` text NOT NULL,
  `category` varchar(32) NOT NULL,
  `expect_item` varchar(128) NOT NULL,
  `expires_at` datetime NOT NULL,
  `item_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_idle_draft_owner` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_message_attachment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_message_attachment` (
  `message_id` bigint NOT NULL,
  `body` text NOT NULL,
  PRIMARY KEY (`message_id`),
  CONSTRAINT `fk_agent_attachment_message` FOREIGN KEY (`message_id`) REFERENCES `ai_message` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_prompt_active`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_prompt_active` (
  `scene` varchar(32) NOT NULL,
  `version_id` bigint NOT NULL,
  PRIMARY KEY (`scene`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_prompt_version`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_prompt_version` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `scene` varchar(32) NOT NULL,
  `content` text NOT NULL,
  `created_by` bigint NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_agent_prompt_scene` (`scene`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `agent_run`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_run` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `session_id` bigint DEFAULT NULL,
  `prompt_version` bigint NOT NULL,
  `model_name` varchar(120) NOT NULL,
  `tools` varchar(300) NOT NULL,
  `elapsed_ms` bigint NOT NULL,
  `status` varchar(16) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `ai_call_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_call_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `scene` varchar(64) NOT NULL DEFAULT '' COMMENT 'AI场景',
  `model` varchar(32) DEFAULT NULL,
  `prompt_tokens` int NOT NULL DEFAULT '0',
  `completion_tokens` int NOT NULL DEFAULT '0',
  `cost_ms` int NOT NULL DEFAULT '0' COMMENT '耗时毫秒',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0成功 1失败',
  `error_msg` varchar(255) DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`),
  KEY `idx_create_time` (`create_time`),
  KEY `idx_ai_call_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI调用日志表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `ai_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_config` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `config_key` varchar(64) NOT NULL COMMENT '配置键',
  `config_value` varchar(512) NOT NULL DEFAULT '' COMMENT '配置值',
  `description` varchar(255) DEFAULT NULL,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config_key` (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI配置表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `ai_faq`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_faq` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `question` varchar(200) NOT NULL COMMENT '标准问题',
  `similar_questions` text COMMENT '相似问法，每行一条',
  `answer` text NOT NULL COMMENT '标准答案',
  `category` varchar(32) NOT NULL DEFAULT '通用' COMMENT '分类',
  `enabled` tinyint NOT NULL DEFAULT '1' COMMENT '1启用 0停用',
  `index_state` varchar(16) NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING/INDEXING/READY/FAILED',
  `index_error` varchar(200) DEFAULT NULL COMMENT '索引失败原因',
  `index_attempts` int NOT NULL DEFAULT '0' COMMENT '索引尝试次数',
  `vector_version` char(36) DEFAULT NULL COMMENT '当前生效的向量版本',
  `hit_count` int NOT NULL DEFAULT '0' COMMENT '命中次数',
  `last_hit_at` datetime DEFAULT NULL COMMENT '最近命中时间',
  `created_by` bigint DEFAULT NULL COMMENT '创建管理员',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ai_faq_poll` (`index_state`,`enabled`),
  KEY `idx_ai_faq_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='校园向导 FAQ 标准问答';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `ai_message`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_message` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `session_id` bigint NOT NULL COMMENT '所属会话',
  `role` varchar(10) NOT NULL COMMENT 'user/assistant/system',
  `content` mediumtext NOT NULL COMMENT '娑堟伅鍐呭?锛堝浘鐗囨秷鎭?负 base64锛',
  `tokens` int NOT NULL DEFAULT '0' COMMENT '消耗token数',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_session` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI消息表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `ai_session`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_session` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL COMMENT '所属用户',
  `scene` varchar(16) NOT NULL DEFAULT 'chat' COMMENT '场景 chat/pdf/code/outline',
  `title` varchar(64) NOT NULL DEFAULT '新会话',
  `doc_id` bigint DEFAULT NULL COMMENT '关联PDF文档（pdf场景）',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_scene` (`user_id`,`scene`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI会话表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `campus_answer`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `campus_answer` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `question_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `content` text NOT NULL,
  `is_accepted` tinyint DEFAULT '0',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_answer_qid` (`question_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='校园互助问答-回答';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `campus_question`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `campus_question` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `title` varchar(128) NOT NULL,
  `content` text,
  `category` varchar(32) DEFAULT '其他',
  `status` tinyint DEFAULT '0' COMMENT '0待答 1已解决',
  `accepted_answer_id` bigint DEFAULT NULL,
  `view_count` int DEFAULT '0',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_question_status` (`status`),
  KEY `idx_question_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='校园互助问答-问题';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_conversation`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_conversation` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user1_id` bigint DEFAULT NULL,
  `user2_id` bigint DEFAULT NULL,
  `last_message_id` bigint DEFAULT NULL,
  `last_message_summary` varchar(255) DEFAULT NULL,
  `last_message_time` datetime DEFAULT NULL,
  `context_type` varchar(32) DEFAULT NULL,
  `context_id` bigint DEFAULT NULL,
  `context_title` varchar(128) DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `group_name` varchar(32) DEFAULT NULL,
  `group_owner_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_chat_user_pair` (`user1_id`,`user2_id`),
  KEY `idx_chat_last_time` (`last_message_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='一对一私信会话';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_conversation_member`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_conversation_member` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `conversation_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `unread_count` int NOT NULL DEFAULT '0',
  `last_read_message_id` bigint DEFAULT NULL,
  `read_time` datetime DEFAULT NULL,
  `muted` tinyint NOT NULL DEFAULT '0',
  `hidden` tinyint NOT NULL DEFAULT '0',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `pinned` tinyint NOT NULL DEFAULT '0',
  `joined_after_message_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_chat_member` (`conversation_id`,`user_id`),
  KEY `idx_chat_member_unread` (`user_id`,`unread_count`,`hidden`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='私信会话成员状态';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_group_invite`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_group_invite` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `conversation_id` bigint NOT NULL,
  `invitee_id` bigint NOT NULL,
  `inviter_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_chat_group_invite` (`conversation_id`,`invitee_id`),
  KEY `idx_group_invitee` (`invitee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `chat_message`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_message` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `conversation_id` bigint NOT NULL,
  `sender_id` bigint NOT NULL,
  `receiver_id` bigint DEFAULT NULL,
  `client_message_id` varchar(64) NOT NULL,
  `message_type` varchar(16) NOT NULL COMMENT 'text/image',
  `content` mediumtext NOT NULL,
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0已发送 1已读',
  `read_time` datetime DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_chat_idempotent` (`sender_id`,`client_message_id`),
  KEY `idx_chat_history` (`conversation_id`,`id`),
  KEY `idx_chat_receiver_unread` (`receiver_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='私信消息';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `draw_game_member`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `draw_game_member` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `room_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `seat_no` tinyint NOT NULL,
  `nickname` varchar(40) NOT NULL,
  `avatar` mediumtext,
  `score` int NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `joined_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_visited_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_draw_game_member_room_user` (`room_id`,`user_id`),
  KEY `idx_draw_game_member_room_seat` (`room_id`,`seat_no`),
  KEY `idx_draw_game_member_recent` (`user_id`,`last_visited_at`),
  KEY `idx_draw_game_member_active` (`room_id`,`active`),
  CONSTRAINT `fk_draw_game_member_room` FOREIGN KEY (`room_id`) REFERENCES `draw_game_room` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_draw_game_member_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='你画我猜房间成员';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `draw_game_room`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `draw_game_room` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `room_code` varchar(12) NOT NULL,
  `owner_user_id` bigint NOT NULL,
  `title` varchar(40) NOT NULL DEFAULT '校园画画房',
  `private_room` tinyint(1) NOT NULL DEFAULT '0',
  `password_hash` varchar(100) DEFAULT NULL,
  `max_players` tinyint NOT NULL DEFAULT '6',
  `rounds_per_player` tinyint NOT NULL DEFAULT '1',
  `status` varchar(16) NOT NULL DEFAULT 'WAITING',
  `current_turn` int NOT NULL DEFAULT '0',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_draw_game_room_code` (`room_code`),
  KEY `idx_draw_game_room_status_created` (`status`,`private_room`,`created_at`),
  KEY `idx_draw_game_room_owner` (`owner_user_id`),
  CONSTRAINT `fk_draw_game_room_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='你画我猜房间';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `draw_game_round`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `draw_game_round` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `room_id` bigint NOT NULL,
  `turn_number` int NOT NULL,
  `drawer_user_id` bigint NOT NULL,
  `word` varchar(40) NOT NULL,
  `snapshot_resource_id` bigint DEFAULT NULL,
  `drawing_data` mediumtext,
  `status` varchar(16) NOT NULL DEFAULT 'PLAYING',
  `started_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ended_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_draw_game_round_turn` (`room_id`,`turn_number`),
  KEY `idx_draw_game_round_gallery` (`status`,`ended_at`),
  KEY `idx_draw_game_round_drawer` (`drawer_user_id`,`started_at`),
  KEY `idx_draw_game_round_snapshot` (`snapshot_resource_id`),
  CONSTRAINT `fk_draw_game_round_drawer` FOREIGN KEY (`drawer_user_id`) REFERENCES `user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_draw_game_round_room` FOREIGN KEY (`room_id`) REFERENCES `draw_game_room` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_draw_game_round_snapshot` FOREIGN KEY (`snapshot_resource_id`) REFERENCES `upload_resource` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='你画我猜回合与作品';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `draw_game_word`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `draw_game_word` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `word` varchar(40) NOT NULL,
  `category` varchar(24) NOT NULL DEFAULT '校园生活',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_draw_game_word` (`word`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='你画我猜词库';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `favorite`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `favorite` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `target_type` varchar(16) NOT NULL,
  `target_id` bigint NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_target` (`user_id`,`target_type`,`target_id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `friendship`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `friendship` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user1_id` bigint NOT NULL,
  `user2_id` bigint NOT NULL,
  `requester_id` bigint NOT NULL,
  `greeting` varchar(80) NOT NULL DEFAULT '',
  `status` varchar(12) NOT NULL,
  `update_time` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_friendship_pair` (`user1_id`,`user2_id`),
  KEY `idx_friendship_user2` (`user2_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `idle_appointment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idle_appointment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `item_id` bigint NOT NULL,
  `buyer_id` bigint NOT NULL COMMENT '预约方',
  `seller_id` bigint NOT NULL COMMENT '物品所属方',
  `message` varchar(255) DEFAULT NULL COMMENT '预约留言',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0待确认 1已接受 2已拒绝 3已完成 4已取消',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_item` (`item_id`),
  KEY `idx_buyer` (`buyer_id`),
  KEY `idx_seller` (`seller_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='闲置预约表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `idle_handoff`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idle_handoff` (
  `appointment_id` bigint NOT NULL,
  `version` int NOT NULL DEFAULT '0',
  `proposed_by` bigint DEFAULT NULL,
  `meeting_at` datetime DEFAULT NULL,
  `location` varchar(128) DEFAULT NULL,
  `confirmed` tinyint NOT NULL DEFAULT '0',
  `buyer_done` tinyint NOT NULL DEFAULT '0',
  `seller_done` tinyint NOT NULL DEFAULT '0',
  `reminder_sent` tinyint NOT NULL DEFAULT '0',
  PRIMARY KEY (`appointment_id`),
  KEY `idx_idle_handoff_reminder` (`confirmed`,`reminder_sent`,`meeting_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `idle_item`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idle_item` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL COMMENT '发布者',
  `title` varchar(64) NOT NULL,
  `description` text COMMENT '物品描述',
  `images` mediumtext COMMENT '鍥剧墖 JSON 鏁扮粍锛坆ase64 data URI锛',
  `expect_item` varchar(128) DEFAULT NULL COMMENT '期望换物',
  `category` varchar(32) DEFAULT NULL COMMENT '分类',
  `audit_status` tinyint NOT NULL DEFAULT '0' COMMENT '0待审核 1通过 2驳回',
  `audit_reason` varchar(255) DEFAULT NULL,
  `ai_risk_level` tinyint DEFAULT NULL COMMENT '0低风险 1中风险 2高风险',
  `ai_audit_reason` varchar(500) DEFAULT NULL,
  `ai_audit_time` datetime DEFAULT NULL,
  `audit_source` varchar(16) NOT NULL DEFAULT 'manual',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0在架 1已预约 2已完成 3已下架',
  `view_count` int NOT NULL DEFAULT '0',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `audit_revision` char(36) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_status` (`audit_status`,`status`),
  KEY `idx_user` (`user_id`),
  KEY `idx_idle_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='闲置物品表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `idle_review`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idle_review` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `appointment_id` bigint NOT NULL,
  `from_user_id` bigint NOT NULL COMMENT '评价方',
  `to_user_id` bigint NOT NULL COMMENT '被评价方',
  `score` tinyint NOT NULL COMMENT '1-5分',
  `content` varchar(255) DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_appoint_from` (`appointment_id`,`from_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='闲置互评表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `kb_chunk`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kb_chunk` (
  `id` char(36) NOT NULL,
  `document_id` bigint NOT NULL,
  `version` char(36) NOT NULL,
  `page_number` int NOT NULL,
  `body` text NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_kb_chunk_version` (`document_id`,`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `kb_document`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kb_document` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `pdf_id` bigint NOT NULL,
  `owner_id` bigint NOT NULL,
  `scope` varchar(10) NOT NULL DEFAULT 'PRIVATE',
  `state` varchar(16) NOT NULL,
  `active_version` char(36) DEFAULT NULL,
  `error_message` varchar(200) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `pdf_id` (`pdf_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `kb_index_job`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kb_index_job` (
  `document_id` bigint NOT NULL,
  `state` varchar(12) NOT NULL,
  `attempt_token` char(36) DEFAULT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `available_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`document_id`),
  KEY `idx_kb_job_poll` (`state`,`available_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `lost_found`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lost_found` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `type` tinyint NOT NULL DEFAULT '0' COMMENT '0失物 1招领',
  `title` varchar(64) NOT NULL,
  `description` text,
  `images` mediumtext,
  `location` varchar(128) DEFAULT NULL COMMENT '丢失/拾获地点',
  `happen_time` datetime DEFAULT NULL COMMENT '发生时间',
  `contact` varchar(64) DEFAULT NULL COMMENT '联系方式',
  `audit_status` tinyint NOT NULL DEFAULT '0',
  `audit_reason` varchar(255) DEFAULT NULL,
  `ai_risk_level` tinyint DEFAULT NULL COMMENT '0低风险 1中风险 2高风险',
  `ai_audit_reason` varchar(500) DEFAULT NULL,
  `ai_audit_time` datetime DEFAULT NULL,
  `audit_source` varchar(16) NOT NULL DEFAULT 'manual',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0进行中 1已完成 2已下架',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_status` (`audit_status`,`type`),
  KEY `idx_user` (`user_id`),
  KEY `idx_lost_audit_status` (`audit_status`,`status`),
  KEY `idx_lost_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='失物招领表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `lost_found_claim`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lost_found_claim` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `lost_found_id` bigint NOT NULL,
  `claim_user_id` bigint NOT NULL,
  `message` varchar(255) DEFAULT NULL,
  `contact` varchar(64) DEFAULT NULL,
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0待确认 1已同意 2已拒绝 3已归还',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lf` (`lost_found_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `message`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `message` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL COMMENT '接收人',
  `type` varchar(32) NOT NULL DEFAULT 'system' COMMENT 'system/interact/audit/private_message',
  `title` varchar(64) NOT NULL,
  `content` varchar(500) DEFAULT NULL,
  `biz_type` varchar(16) DEFAULT NULL COMMENT '业务类型 idle/activity/...',
  `biz_id` bigint DEFAULT NULL COMMENT '业务ID',
  `is_read` tinyint NOT NULL DEFAULT '0' COMMENT '0未读 1已读',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `private_unread_key` varchar(96) GENERATED ALWAYS AS ((case when ((`type` = _utf8mb4'private_message') and (`is_read` = 0)) then concat(`user_id`,_utf8mb4':',`biz_type`,_utf8mb4':',`biz_id`) else NULL end)) STORED,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_private_unread_aggregate` (`private_unread_key`),
  KEY `idx_user_read` (`user_id`,`is_read`),
  KEY `idx_message_user_id` (`user_id`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='消息通知表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `notice`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notice` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `admin_id` bigint NOT NULL COMMENT '发布管理员',
  `title` varchar(64) NOT NULL,
  `content` text COMMENT 'Markdown内容',
  `cover` mediumtext COMMENT '灏侀潰鍥撅紙base64 data URI锛',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0草稿 1已发布 2已下线',
  `publish_time` datetime DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_notice_status_publish` (`status`,`publish_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='公告表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `pdf_document`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pdf_document` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_url` longtext NOT NULL COMMENT 'Base64 Data URI or legacy file location',
  `page_count` int NOT NULL DEFAULT '0',
  `text_content` longtext COMMENT 'PDFBox提取全文',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0解析中 1成功 2失败-扫描件',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='PDF文档表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `post`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `post` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `content` text NOT NULL,
  `images` mediumtext,
  `like_count` int NOT NULL DEFAULT '0',
  `comment_count` int NOT NULL DEFAULT '0',
  `audit_status` tinyint NOT NULL DEFAULT '0',
  `audit_reason` varchar(255) DEFAULT NULL,
  `ai_risk_level` tinyint DEFAULT NULL COMMENT '0低风险 1中风险 2高风险',
  `ai_audit_reason` varchar(500) DEFAULT NULL,
  `ai_audit_time` datetime DEFAULT NULL,
  `audit_source` varchar(16) NOT NULL DEFAULT 'manual',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_status` (`audit_status`),
  KEY `idx_user` (`user_id`),
  KEY `idx_post_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='动态表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `post_comment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `post_comment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `post_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `content` varchar(500) NOT NULL,
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0正常 1命中敏感词隐藏',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_post` (`post_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='动态评论表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `post_like`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `post_like` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `post_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_post_user` (`post_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='动态点赞表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `prompt_template`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `prompt_template` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `scene` varchar(16) NOT NULL COMMENT 'chat/code_fix/pdf/outline/quiz',
  `name` varchar(64) NOT NULL COMMENT '模板名',
  `content` text NOT NULL COMMENT '模板内容，含 {question} 等占位符',
  `enabled` tinyint NOT NULL DEFAULT '1' COMMENT '1启用 0停用',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_scene` (`scene`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='提示词模板表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `report`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `report` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `reporter_id` bigint NOT NULL COMMENT '举报人',
  `target_type` varchar(16) NOT NULL COMMENT 'idle/activity/lostfound/post/comment',
  `target_id` bigint NOT NULL,
  `reason_type` varchar(32) NOT NULL COMMENT '举报类型',
  `reason` varchar(500) DEFAULT NULL,
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0待处理 1已处理',
  `handle_result` varchar(255) DEFAULT NULL,
  `handler_id` bigint DEFAULT NULL COMMENT '处理管理员',
  `handle_time` datetime DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`),
  KEY `idx_target` (`target_type`,`target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='举报表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `sensitive_word`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sensitive_word` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `word` varchar(32) NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_word` (`word`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='敏感词库';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `student_password_recovery`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `student_password_recovery` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ticket_hash` char(64) COLLATE utf8mb4_general_ci NOT NULL,
  `student_no` varchar(32) COLLATE utf8mb4_general_ci NOT NULL,
  `claimed_name` varchar(64) COLLATE utf8mb4_general_ci NOT NULL,
  `contact` varchar(80) COLLATE utf8mb4_general_ci NOT NULL,
  `explanation` varchar(500) COLLATE utf8mb4_general_ci NOT NULL,
  `status` varchar(16) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'PENDING',
  `decision_reason` varchar(500) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `decided_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ticket_hash` (`ticket_hash`),
  KEY `idx_recovery_status` (`status`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `study_partner`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `study_partner` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `subject` varchar(64) NOT NULL COMMENT '科目/领域',
  `goal` varchar(128) DEFAULT '' COMMENT '目标',
  `schedule` varchar(255) DEFAULT '' COMMENT '可搭时间',
  `intro` varchar(500) DEFAULT '' COMMENT '自我介绍',
  `contact` varchar(64) DEFAULT '' COMMENT '联系方式',
  `images` mediumtext COMMENT '图片 JSON 数组',
  `status` tinyint DEFAULT '0' COMMENT '0匹配中 1已找到',
  `audit_status` tinyint DEFAULT '0' COMMENT '0待审 1通过 2驳回',
  `audit_reason` varchar(255) DEFAULT NULL,
  `ai_risk_level` tinyint DEFAULT NULL COMMENT 'AI风险等级0低1中2高',
  `ai_audit_reason` varchar(255) DEFAULT NULL COMMENT 'AI审核理由',
  `ai_audit_time` datetime DEFAULT NULL COMMENT 'AI审核时间',
  `audit_source` varchar(20) DEFAULT 'manual' COMMENT '审核来源 manual/ai/ai_manual',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_partner_audit` (`audit_status`,`status`),
  KEY `idx_partner_subject` (`subject`),
  KEY `idx_partner_user` (`user_id`,`id`),
  KEY `idx_partner_time_user` (`create_time`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='学习搭子';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `system_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_config` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `config_key` varchar(64) NOT NULL COMMENT '配置键',
  `config_value` text COMMENT '配置值（文本型，支持长内容/JSON/逗号分隔列表）',
  `value_type` varchar(16) NOT NULL DEFAULT 'string' COMMENT '值类型：string/int/long/double/bool/json/list',
  `description` varchar(255) DEFAULT NULL COMMENT '配置说明',
  `category` varchar(32) NOT NULL DEFAULT 'basic' COMMENT '分组：basic/site/security/audit/chat/upload',
  `sort` int NOT NULL DEFAULT '0' COMMENT '同组内排序',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config_key` (`config_key`),
  KEY `idx_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='通用系统配置表（热更新）';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `upload_resource`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `upload_resource` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `owner_user_id` bigint NOT NULL,
  `resource_url` mediumtext NOT NULL,
  `resource_type` varchar(16) NOT NULL COMMENT 'image/file',
  `content_type` varchar(128) DEFAULT NULL,
  `file_size` bigint NOT NULL DEFAULT '0',
  `biz_type` varchar(32) DEFAULT NULL,
  `biz_id` bigint DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_upload_owner` (`owner_user_id`,`resource_type`),
  KEY `idx_upload_biz` (`biz_type`,`biz_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='上传资源归属与消费记录';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `student_no` varchar(20) DEFAULT NULL COMMENT '学号（注册必填，仅格式校验）',
  `nickname` varchar(32) NOT NULL DEFAULT '' COMMENT '昵称',
  `password` varchar(100) DEFAULT NULL COMMENT 'BCrypt密码，小程序自动建号可为空',
  `phone` varchar(11) DEFAULT NULL COMMENT '手机号，账号合并绑定用',
  `avatar` mediumtext COMMENT '澶村儚锛坆ase64 data URI锛',
  `gender` tinyint NOT NULL DEFAULT '0' COMMENT '0未知 1男 2女',
  `bio` varchar(255) DEFAULT NULL COMMENT '个人简介',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0正常 1禁用',
  `last_login_time` datetime DEFAULT NULL COMMENT '最近登录时间（今日活跃口径）',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `temporary_password_expires_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_student_no` (`student_no`),
  KEY `idx_user_create_time` (`create_time`),
  KEY `idx_user_last_login_time` (`last_login_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='用户表';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `user_block`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_block` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `blocked_user_id` bigint NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_block` (`user_id`,`blocked_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='用户拉黑关系';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `verified_student_phone`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `verified_student_phone` (
  `user_id` bigint NOT NULL,
  `phone` char(11) COLLATE utf8mb4_general_ci NOT NULL,
  `verified_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `wrong_question`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `wrong_question` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `subject` varchar(32) NOT NULL DEFAULT '' COMMENT '学科',
  `tag` varchar(32) DEFAULT NULL COMMENT '标签',
  `question` text NOT NULL COMMENT '题目',
  `correct_answer` text COMMENT '正确答案',
  `my_answer` text COMMENT '我的答案',
  `error_reason` varchar(64) DEFAULT NULL COMMENT '错误原因（概念不清/审题错误等）',
  `question_type` varchar(16) DEFAULT NULL COMMENT '题型（选择/填空/简答等）',
  `chapter` varchar(64) DEFAULT NULL COMMENT '章节',
  `difficulty` varchar(16) DEFAULT NULL COMMENT '难度（易/中/难）',
  `knowledge_points` varchar(255) DEFAULT NULL COMMENT '知识点（逗号分隔）',
  `question_image` mediumtext COMMENT '棰樼洰鍥剧墖锛坆ase64 data URI锛',
  `note` text COMMENT '我的笔记',
  `analyze_status` tinyint NOT NULL DEFAULT '0' COMMENT 'AI整理状态 0未整理 1整理失败 2已整理',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '掌握状态 0待复习 1复习中 2基本掌握 3已掌握',
  `mastery_score` int NOT NULL DEFAULT '0' COMMENT '掌握度 0-100',
  `review_count` int NOT NULL DEFAULT '0' COMMENT '复习次数',
  `wrong_count` int NOT NULL DEFAULT '1' COMMENT '错误次数',
  `consecutive_correct_count` int NOT NULL DEFAULT '0' COMMENT '连续答对次数',
  `last_review_time` datetime DEFAULT NULL COMMENT '最近复习时间',
  `next_review_time` datetime DEFAULT NULL COMMENT '下次复习时间',
  `analysis` text COMMENT '解析',
  `source` varchar(16) NOT NULL DEFAULT 'manual' COMMENT 'manual手动/ai自动',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_subject` (`user_id`,`subject`),
  KEY `idx_user_status` (`user_id`,`status`),
  KEY `idx_user_next_review` (`user_id`,`next_review_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='错题本';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `wrong_question_generated`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `wrong_question_generated` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `wrong_question_id` bigint NOT NULL COMMENT '来源错题',
  `question` text NOT NULL COMMENT '练习题题目',
  `options` text COMMENT '选项 JSON 数组（选择题）',
  `answer` text COMMENT '正确答案',
  `analysis` text COMMENT '解析',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0练习中 1已加入错题本',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_src` (`user_id`,`wrong_question_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI生成练习题记录';
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `wrong_question_review`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `wrong_question_review` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `wrong_question_id` bigint NOT NULL,
  `user_answer` text COMMENT '本次作答',
  `is_correct` tinyint NOT NULL DEFAULT '0' COMMENT '0未答对 1答对',
  `mastery_level` tinyint NOT NULL DEFAULT '0' COMMENT '0仍然不会 1有点理解 2基本掌握 3已完全掌握',
  `review_note` varchar(500) DEFAULT NULL COMMENT '复习备注',
  `review_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_qid` (`user_id`,`wrong_question_id`),
  KEY `idx_review_time` (`user_id`,`review_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='错题复习记录';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

