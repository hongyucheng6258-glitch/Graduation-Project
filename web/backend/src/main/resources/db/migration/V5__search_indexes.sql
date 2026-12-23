-- MySQL's ngram parser also indexes Chinese text without whitespace.
SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='kb_chunk')
    AND NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
        AND table_name='kb_chunk' AND index_name='ft_kb_body'),
    'ALTER TABLE kb_chunk ADD FULLTEXT INDEX ft_kb_body(body) WITH PARSER ngram', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='activity')
    AND NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
        AND table_name='activity' AND index_name='idx_activity_open'),
    'ALTER TABLE activity ADD INDEX idx_activity_open(audit_status,status,end_time)', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;
