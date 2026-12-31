-- Older Docker init sessions read the UTF-8 defaults through a latin1 client.
-- Match only the two known byte sequences. Never replace customized templates.
SET NAMES utf8mb4;
SET @practice_name = '同类练习模板';
SET @practice_body = '请根据原错题生成一道同类型、同难度的新练习题。只输出 JSON 对象，不要输出 Markdown 或其他文字。\n格式：{"question":"新题题目","options":[],"answer":"正确答案","analysis":"详细解析"}\n选择题的 options 填写带字母的选项，answer 填写正确选项字母；其他题型的 options 为空数组。\n学科：{subject}\n原题：{question_text}\n原答案：{correct_answer}\n原解析：{analysis}';
SET @old_name = CONVERT(CONVERT(CAST(@practice_name AS BINARY) USING latin1) USING utf8mb4);
SET @old_body = CONVERT(CONVERT(CAST(@practice_body AS BINARY) USING latin1) USING utf8mb4);

START TRANSACTION;
UPDATE prompt_template SET name = @practice_name
 WHERE scene = 'practice' AND BINARY name = BINARY @old_name;
UPDATE prompt_template SET content = @practice_body
 WHERE scene = 'practice' AND BINARY content = BINARY @old_body;

UPDATE ai_faq
   SET answer = '进入「校园活动」打开详情，点「立即报名」，填写说明后提交。待审批的报名会预占名额，审批通过后计入已通过人数。报名取消或被驳回后释放名额。满员时可按页面提示加入候补，收到递补邀请后须在保留期内提交报名。报名截止后不能再申请。',
       index_state = 'PENDING', index_error = NULL, index_attempts = 0
 WHERE question = '校园活动怎么报名？' AND BINARY answer = BINARY '进入「校园活动」打开活动详情，点「立即报名」，填写报名说明（可写组队信息）后提交，等待发起人审批。通过后名额才算占用；报名截止、名额已满或时间冲突时无法报名。';
COMMIT;
