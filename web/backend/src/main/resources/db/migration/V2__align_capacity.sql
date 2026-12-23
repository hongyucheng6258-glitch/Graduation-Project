-- Keep V1 and legacy Compose migrations immutable. Widen only the original column types.
-- 9 x 3 MiB images become ~36 MiB in a JSON array after Base64 encoding.

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='idle_item' AND column_name='images' AND DATA_TYPE='mediumtext'),
    'ALTER TABLE idle_item MODIFY images LONGTEXT NULL', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='lost_found' AND column_name='images' AND DATA_TYPE='mediumtext'),
    'ALTER TABLE lost_found MODIFY images LONGTEXT NULL', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='post' AND column_name='images' AND DATA_TYPE='mediumtext'),
    'ALTER TABLE post MODIFY images LONGTEXT NULL', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='upload_resource' AND column_name='resource_url' AND DATA_TYPE='mediumtext'),
    'ALTER TABLE upload_resource MODIFY resource_url LONGTEXT NOT NULL', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='ai_call_log' AND column_name='scene' AND CHARACTER_MAXIMUM_LENGTH < 64),
    'ALTER TABLE ai_call_log MODIFY scene VARCHAR(64) NOT NULL DEFAULT ''''', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;

SET @ddl = IF(EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='study_partner')
    AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
    AND table_name='study_partner' AND column_name='images'),
    'ALTER TABLE study_partner ADD COLUMN images MEDIUMTEXT NULL', 'DO 0');
PREPARE campus_ddl FROM @ddl;
EXECUTE campus_ddl;
DEALLOCATE PREPARE campus_ddl;
