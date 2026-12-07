-- 校园向导 FAQ 种子数据（管理端可继续维护）。
-- 由 agent-migrate 在 23-faq-seed.sql 中执行；首次写入为 PENDING，后端进程会自动生成向量。

INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('校园向导能做什么？', '校园AI助手有哪些功能\n校园向导可以帮我做什么\n这个AI助手能干什么\n校园助手能帮我做什么\nAI助手有什么功能\n校园向导怎么用\n你能帮我做什么', '梧桐校园向导可以查校园规定和办事指南，查当前活动、活动详情和我的报名情况，搜索二手闲置、失物招领、找搭子和互助问答，还能帮你起草发布或报名内容。涉及提交的操作会先给草稿，由你确认后执行。', '校园向导', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么让校园向导帮我发布信息？', '能让AI帮我发布二手吗\n怎么用向导发布活动\n可以让助手帮我写报名信息吗\n能帮我发个帖子吗\n让AI帮我发布信息\n助手能帮我发布吗\n怎么让AI帮我写内容\n帮我发个二手帖子\n能不能帮我发帖子\n让AI帮我发二手\n帮我发个帖子', '直接告诉向导你要做什么，例如“帮我发布一个九成新的篮球”“我想报名周五的志愿活动”，并给出标题、时间、地点、人数等已知信息。向导会查询并生成草稿，确认无误后跳到对应发布或报名页面提交；它不会替你直接发布。', '校园向导', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('二手闲置怎么发布？', '怎么把闲置物品挂出去\n闲置物品发布流程\n我想卖二手书怎么操作\n旧书怎么卖\n闲置怎么发布\n怎么卖东西\n二手物品怎么上架\n旧书想卖掉怎么发布\n想卖旧书怎么弄\n二手书怎么卖\n东西想卖掉怎么发', '进入「闲置互换」点「发布闲置」，填写标题、分类、物品描述、期望换物和图片，提交后等待管理员审核，审核通过后才会展示。发布页的 AI 智能估价可以给出参考价和卖点文案。', '闲置互换', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么预约二手物品并联系卖家？', '看中闲置怎么联系对方\n二手怎么预约面交\n闲置物品怎么约卖家\n怎么约卖家见面\n二手怎么联系卖家\n看中东西怎么约对方\n怎么和卖家约时间\n看中一个东西怎么约卖家\n怎么约卖家\n约卖家见面\n怎么预约看中的物品\n看中一个二手键盘怎么约卖家', '打开物品详情，点「联系发布者」，填写交换方式、时间地点的留言后「确认预约」，之后在「我的预约」查看进度并继续沟通。互换完成后可以互评。平台不提供线上支付，建议当面验货再交易。', '闲置互换', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('二手交易怎么防止被骗？', '闲置交易安全吗\n买卖二手要注意什么\n可以先给卖家转账吗', '平台不提供担保交易和线上支付。请当面验货、当面交付，不要提前转账或交定金；尽量选择校内公共场所见面，保留聊天记录。遇到要求脱离平台付款、冒充客服或索要验证码的，直接拒绝并举报。', '安全', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('校园活动怎么报名？', '活动报名流程是什么\n怎么参加学校活动\n报名活动在哪里操作', '进入「校园活动」打开活动详情，点「立即报名」，填写报名说明（可写组队信息）后提交，等待发起人审批。通过后名额才算占用；报名截止、名额已满或时间冲突时无法报名。', '校园活动', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('活动怎么签到和取消报名？', '活动现场怎么签到\n报名后怎么取消\n活动签到二维码在哪', '报名通过后，签到开放时在活动详情点「活动签到」，扫描发起人提供的二维码或粘贴签到内容提交。未签到前可在详情页「取消报名」；已签到不能取消，缺席可能影响后续报名。', '校园活动', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('失物招领怎么发布？', '东西丢在哪里登记\n捡到物品怎么找失主\n失物招领发布流程\n校园卡丢了怎么办\n东西丢了怎么发布\n捡到东西怎么发布\n失物招领在哪发\n校园卡丢了在哪发布\n丢了东西在哪发\n失物在哪登记\n东西丢了在哪登记', '进入「失物招领」点「发布」，选择“我丢了东西（失物）”或“我捡到东西（招领）”，填写标题、描述、地点、发生时间和联系方式，可上传图片。信息会公开展示，也可在详情页私信发布者。', '失物招领', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么找搭子？', '找搭子功能怎么用\n想找人一起自习怎么发布\n搭子需求怎么联系\n怎么找人一起学习\n想找搭子怎么发布\n找人一起跑步\n搭子怎么发', '进入「找搭子」浏览现有需求，或点「发布需求」填写活动类型、时间、地点、人数和联系方式。感兴趣可点「私信邀约」直接沟通。首次见面建议选校内公共场所，不要轻易透露住址等隐私。', '找搭子', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('互助问答怎么提问和采纳答案？', '校园问答怎么用\n怎么在问答区提问\n同学回答后怎么选最佳答案\n怎么向同学提问\n有问题怎么提问\n校园问答在哪提问\n想请同学帮忙怎么提问', '进入「校园问答」点「我要提问」，填写标题和问题描述发布；同学回答后，提问者可在回答下点「采纳为最佳回答」，问题会标记为已解决。等不及时可点「让 AI 参考回答」，但内容仅供参考。', '互助问答', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('校园圈怎么发帖互动？', '校园圈怎么发动态\n怎么给同学点赞评论\n校园圈可以发什么', '进入「校园圈」可以发布图文动态，浏览同学内容并点赞、评论。请遵守社区规范，不发布广告、辱骂或他人隐私；违规内容可在帖子菜单中选择举报。', '校园圈', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('通知和消息在哪里查看？', '学校公告在哪看\n互动消息在哪里找\n怎么查看系统通知\n学校通知在哪看\n怎么看校园通知\n公告在哪里看\n通知在哪里', '「校园通知」查看学校和平台发布的公告；「消息中心」汇总点赞、评论、报名、好友申请等互动提醒；私信会话在「聊天」里。重要通知以校园通知为准。', '消息通知', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么私信同学和添加好友？', '怎么给同学发私信\n好友申请在哪里处理\n怎么加别人为好友\n怎么私聊别人\n私信怎么发\n怎么给别人发消息\n在哪里发私信\n私聊一个同学\n怎么私聊同学\n给同学发私聊\n怎么发起私聊', '在用户主页、帖子或内容详情点「发私信/私信」，即可发起会话。添加好友在「通讯录」里搜索同学并发送申请，对方同意后出现在好友列表；也可以在通讯录直接私信好友。', '消息通知', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('忘记密码怎么找回？', '密码忘了怎么办\n登录密码想不起来\n怎么申请重置密码', '在登录页点「忘记密码」：已绑定手机号可用手机号找回；否则提交管理员审核申请，填写学号、姓名、可联系方式与说明，凭回执在「查询进度」查看结果。审核通过后用临时密码登录，并按提示修改密码。', '账号', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么注册校园账号？', '新用户怎么注册\n注册需要什么信息\n学号怎么注册\n怎么注册新账号\n如何注册账号\n注册账号流程\n新账号怎么开通\n第一次用怎么注册\n怎么开通账号\n新用户注册\n刚来怎么注册', '在登录页点「注册」，填写 6-20 位数字学号、昵称和 6-32 位密码，输入图形验证码即可注册。毕设演示环境不做真实身份认证，请使用自己的学号，避免重复注册。', '账号', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('怎么修改登录密码？', '在哪里改密码\n想换一个新密码\n修改密码入口', '登录后进入「个人中心」，点「修改密码」，输入原密码和新密码（6-32 位）保存。若当前使用的是管理员发放的临时密码，登录后会先强制修改密码。', '账号', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('3D 校园怎么进入和使用？', '三维校园在哪里打开\n3D校园地图怎么操作\n校园全景怎么浏览\n3D校园在哪\n三维校园怎么进\n校园3D地图\n3D校园入口', '从首页进入「3D 校园」，或直接访问 /campus-3d，无需登录即可浏览。拖动鼠标环视、用 WASD 移动，点击服务门或打开导览点房间名进入服务房间，房间内可查看服务详情、发布内容和发起私信。', '校园生活', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('错题本怎么用？', '错题本有什么功能\n怎么收录错题\n怎么生成复习计划\n错题怎么保存\n错题本在哪\n怎么把错题存起来\n错题怎么记录', '进入「AI 学习 → 错题本」，点「快速收录」录入题目、答案、解析和科目，系统按复习计划提醒回顾。还可以勾选错题生成复习提纲、生成整体复习计划和薄弱点报告。', '学习工具', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('代码纠错和 PDF 问答怎么用？', 'AI代码检查在哪里\n怎么让AI看我的代码\nPDF文档怎么提问\n代码纠错怎么用\nAI能帮我改代码吗\n代码有问题怎么检查\n代码检查在哪\n代码报错怎么办\n代码报错能让AI看吗\n让AI检查代码\n代码错误怎么查', '「AI 学习 → 代码纠错」可粘贴代码，AI 会指出错误并给修改建议；「校园向导」页切换到「PDF 问答」并上传文档后，可针对文档内容提问。AI 结果仅供参考，重要结论请自行核对。', '学习工具', 1, 'PENDING', NULL);
INSERT INTO `ai_faq` (`question`, `similar_questions`, `answer`, `category`, `enabled`, `index_state`, `created_by`) VALUES
('遇到违规内容怎么举报？', '怎么举报不良信息\n有人发广告怎么处理\n内容违规去哪里投诉\n怎么举报帖子\n遇到广告怎么投诉\n举报入口在哪\n怎么投诉违规内容\n看到广告怎么举报\n怎么举报广告\n广告太多怎么投诉\n怎么举报垃圾信息', '在二手、活动、问答、校园圈等内容详情页点「举报」，填写原因提交，管理员核实后会下架内容或处理账号。涉及人身安全、诈骗或骚扰的，请同时联系辅导员、保卫处或报警。', '安全', 1, 'PENDING', NULL);
