-- 梧桐校园 · 活动数据修复脚本（答辩演示用）
-- 执行前已备份：database-backups/activity_message_before_ui_polish_*.sql 与库内 activity_bak_20261207
-- 日期全部相对 CURDATE()，答辩前一天执行即可，不会过期。

-- ========== 1. 分类归一：归入前端 6 个枚举 ==========
UPDATE activity SET category='体育运动' WHERE category IN ('体育竞技','体育');
UPDATE activity SET category='文艺娱乐' WHERE category='文艺演出';
UPDATE activity SET category='学习交流' WHERE category IN ('学术讲座','学习');
UPDATE activity SET category='志愿服务' WHERE category='志愿';
UPDATE activity SET category='其他'     WHERE category IN ('社团活动','社交');

-- ========== 2. 改造 10 条待审活动并直接通过 ==========
UPDATE activity SET title='东区书友会 · 校园摄影漫步',
  description='带上相机沿梧桐大道走一圈，日落后在草坪交换照片。手机和胶片都欢迎，不设门槛。',
  category='文艺娱乐', location='梧桐大道东入口',
  start_time=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 15 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 17 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 12 HOUR,
  max_members=20, audit_status=1, status=0
WHERE id=491;

UPDATE activity SET title='图书馆闭馆前的一小时自习',
  description='每晚闭馆前一小时，三层靠窗那排一起安静自习。到馆后在群里打卡，互相盯进度。',
  category='学习交流', location='图书馆三层靠窗区',
  start_time=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 19 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 21 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 1 DAY) + INTERVAL 18 HOUR,
  max_members=30, audit_status=1, status=0
WHERE id=492;

UPDATE activity SET title='夜跑团 · 环湖五公里',
  description='配速 6 分半，跑完在湖边拉伸十分钟。第一次来直接跟上就行，不点名不掉队。',
  category='体育运动', location='东湖跑道起点',
  start_time=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 20 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 21 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 18 HOUR,
  max_members=40, audit_status=1, status=0
WHERE id=493;

UPDATE activity SET title='高数期末答疑专场',
  description='把不会的题拍下来带来，现场按题型分组讲。重点覆盖极限、级数与多元微分。',
  category='学习交流', location='理科楼 302',
  start_time=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 14 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 16 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 12 HOUR,
  max_members=25, audit_status=1, status=0
WHERE id=494;

UPDATE activity SET title='敬老院冬至陪伴志愿行',
  description='陪老人包一顿饺子，剪指甲、读报纸都可以。统一乘车往返，志愿时长按实际计入。',
  category='志愿服务', location='校门口统一乘车',
  start_time=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 9 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 12 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 2 DAY) + INTERVAL 20 HOUR,
  max_members=15, audit_status=1, status=0
WHERE id=496;

UPDATE activity SET title='校园草坪音乐开放麦',
  description='一把吉他、一个蓝牙音箱就能上场。报名时注明曲目，现场按顺序排麦。',
  category='文艺娱乐', location='中心草坪临时舞台',
  start_time=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 18 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 20 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 16 HOUR,
  max_members=50, audit_status=1, status=0
WHERE id=497;

UPDATE activity SET title='小型机器人创意组队',
  description='带着想法来，现场按方向组队：循迹、机械臂、视觉识别。已有器材可共用。',
  category='竞赛组队', location='创新工坊 B1',
  start_time=DATE_ADD(CURDATE(), INTERVAL 4 DAY) + INTERVAL 14 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 4 DAY) + INTERVAL 17 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 3 DAY) + INTERVAL 22 HOUR,
  max_members=16, audit_status=1, status=0
WHERE id=498;

UPDATE activity SET title='英语口语圆桌 · 期末场',
  description='每桌 6 人，全程英文，主题是这学期最想重来的一件事。不纠音，只求开口。',
  category='学习交流', location='外语楼一层咖啡角',
  start_time=DATE_ADD(CURDATE(), INTERVAL 4 DAY) + INTERVAL 19 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 4 DAY) + INTERVAL 20 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 4 DAY) + INTERVAL 17 HOUR,
  max_members=12, audit_status=1, status=0
WHERE id=499;

UPDATE activity SET title='羽毛球双打交流场',
  description='自由配对打三局，输的一方下场换人。自带球拍，球由组织方提供。',
  category='体育运动', location='体育馆二号场',
  start_time=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 18 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 20 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 16 HOUR,
  max_members=20, audit_status=1, status=0
WHERE id=501;

UPDATE activity SET title='摄影社 · 暗房体验课',
  description='从冲洗到放大走一遍完整流程，每人带一卷自己拍的胶片。器材和药水由社团提供。',
  category='文艺娱乐', location='艺术楼地下一层暗房',
  start_time=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 15 HOUR,
  end_time=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 17 HOUR,
  signup_deadline=DATE_ADD(CURDATE(), INTERVAL 5 DAY) + INTERVAL 12 HOUR,
  max_members=10, audit_status=1, status=0
WHERE id=502;

-- ========== 3. 保留 3 条待审（演示审核闭环），换成不同内容 ==========
UPDATE activity SET title='期末复习笔记交流',
  description='每人带一页整理过的笔记，在研讨室交换复习思路。',
  category='学习交流', location='图书馆二层研讨室'
WHERE id=503;

UPDATE activity SET title='冬季衣物捐赠收集',
  description='八成新以上的冬衣清洗后带来，统一打包寄往对口帮扶学校。',
  category='志愿服务', location='学生活动中心一层'
WHERE id=504;

UPDATE activity SET title='期末自习搭子匹配会',
  description='按科目和作息分组，现场配对，之后一周互相打卡。',
  category='学习交流', location='教学楼 A 座 201'
WHERE id=506;

-- ========== 4. 部分活动置空封面，让前端按分类生成不同插图 ==========
UPDATE activity SET images=NULL WHERE id IN (492,494,496,498,501);

-- ========== 5. 清洗乱码消息 ==========
UPDATE message SET content='收到互评：5 星，评价内容暂时不可用' WHERE id=25;
