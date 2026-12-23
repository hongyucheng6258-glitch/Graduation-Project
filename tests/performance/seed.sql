-- For an empty, isolated Flyway database. Do not run on a shared installation.
SET SESSION cte_max_recursion_depth=22000;
START TRANSACTION;
SET @empty_fixture = NOT EXISTS (SELECT 1 FROM `user`) AND NOT EXISTS (SELECT 1 FROM activity)
    AND NOT EXISTS (SELECT 1 FROM idle_item) AND NOT EXISTS (SELECT 1 FROM post)
    AND NOT EXISTS (SELECT 1 FROM lost_found);
INSERT INTO `user`(student_no,nickname,password) SELECT 'TESTLOCAL','压测','disabled' WHERE @empty_fixture;
SET @author = LAST_INSERT_ID();
INSERT INTO activity(user_id,title,audit_status,status,end_time)
WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<20000)
SELECT @author,CONCAT('阅读交流',n),1,n%3,DATE_ADD(NOW(),INTERVAL 2 DAY) FROM seq WHERE @empty_fixture;
INSERT INTO idle_item(user_id,title,audit_status) SELECT @author,title,1 FROM activity WHERE @empty_fixture;
INSERT INTO lost_found(user_id,title,audit_status) SELECT @author,title,1 FROM activity WHERE @empty_fixture;
INSERT INTO post(user_id,content,audit_status) SELECT @author,title,1 FROM activity WHERE @empty_fixture;
COMMIT;
SELECT @empty_fixture AS seeded;
EXPLAIN SELECT COUNT(*) FROM activity WHERE audit_status=1 AND status IN (0,1) AND (end_time IS NULL OR end_time>NOW());
