# 梧桐校园 · 三维交互式智慧校园服务平台

梧桐校园由 **Vue 3 学生端、Vue 3 管理端、Spring Boot 业务后端和 Python 检索服务**组成。学生可在普通网页使用活动报名、闲置互换、失物认领、学习互助和实时交流，也可在 Three.js 校园内漫游、导航和航拍。学生端校园向导连接实时业务和知识库，管理端智能助手连接待办查询、审核确认与公告草稿；文档解析与向量检索由独立的 Python 服务承担，业务与事务仍全部在 Java 后端。

[功能](#功能) · [智能助手与 RAG](#智能助手与-rag) · [技术架构](#技术架构) · [Docker 快速启动](#docker-快速启动) · [开发与测试](#开发与测试) · [部署说明](./部署说明.md)

## 功能

| 模块 | 已实现的流程 |
| --- | --- |
| 校园活动 | 发布与审核、浏览和报名、发布者审批、候补与限时递补、七天日程、报名冲突提示、活动前站内提醒、相机与相册扫码签到、手动签到及 CSV 导出 |
| 闲置互换 | 发布、分类搜索、双向交换意向与历史评价、收藏、预约、接受或拒绝、交接安排与改约、提醒、双方确认与评价 |
| 失物招领 | 寻物与拾到登记、按物品、时间、地点和首图配色匹配，审核通过后双向通知、申请认领、发布者核实、确认领回 |
| 学习互助 | 学习搭子发布与匹配、双人自习邀约及打卡、互助提问与采纳、代码纠错、OCR 错题录入和复习 |
| 校园社区 | 好友动态分页、动态发布与按需加载图片、评论、点赞、收藏、分享、私信和举报 |
| 你画我猜 | 公开房、私密房、房间码加入、WebSocket 同步画板、轮流作画、猜词、计分与作品展区 |
| 消息与公告 | 站内公告、日程待办、审核和预约结果通知、未读筛选与已读状态 |
| 管理后台 | 数据看板、服务成效、用户管理、内容审核、内容上下架、举报、公告、AI 日志与系统配置。顶部搜索按学号、昵称、内容关键词或工单编号定位记录，返回搜索时恢复结果页码和焦点 |

全站搜索覆盖地点、公告、学习搭子、问答、活动、闲置、失物和动态。参见[校园联动验收与实验数据](./文档/04-测试与实验/校园联动验收.md)。

### 学生日程、候补与交接

- **校园日程**在「我的报名 → 校园日程」中导入按日期填写的课表，查看未来七天的活动、课程、考试、自习、交接、候补截止和待复习题数。通过「请向导规划本周」查看实时简报，按空闲时间和关注的类别推荐活动。普通报名和校园向导的确认卡会提示时间重叠，学生仍可继续提交。已通过的活动会在开始前一小时内发送站内提醒。
- **活动候补**在满员活动的详情页加入，也可在「我的报名 → 我的候补」查看记录。有空位时按加入顺序递补，确认窗口最长 30 分钟，并受报名截止和活动开始时间限制。超时顺延，确认后仍由发布者审批。
- **闲置交接**在「我的预约 → 交接安排」中提出时间和地点，对方可以确认或提出改约。平台会在交接前一小时内提醒双方。到约定时间后，双方分别确认交接才能互评。已有预约仍支持原完成流程，也可选择约定交接。

**三维校园**入口为 `/campus-3d`。按厦门理工学院集美校区的公开地图与实拍近似重建。从西南大门绕过校训石，沿中央绿带可到三鉴湖西岸观景台，经东鉴桥或西鉴桥可走上图文信息中心的弧形台阶。还可漫游明理园、精工园、运动场、生活区、东北门天桥和海翔大道地下通道。使用 WASD 移动、Shift 加速、拖动环视、Esc 暂停，手机使用摇杆和滑动环视。默认启用自动画质。暂停菜单可选流畅、高清和极致，极致档增加近景接触阴影和边缘平滑。按 M 打开全校地图，可搜索 75 个地点并自动行走，包含学生公寓六期、行政楼月季花墙和集美苑接驳步道。底部工具栏还提供五条游览线路、自由航拍、摄影、昼夜与天气调节，环境音默认关闭。活动、失物、课表和交接地点可跳转到室外路线。地图里能按地点查看活动与失物，摄影模式可复制机位链接、拍照并确认发布校园动态。详见[建模、素材与测试说明](./design-assets/xmut/README.md)。

## 智能助手与 RAG

| 能力 | 实现 |
| --- | --- |
| 学生端校园向导 | 通过 Function Calling 调用活动、报名、闲置等业务工具，返回真实数据、原帖入口或操作确认卡。发布活动、提交报名和预约等写入操作由用户确认 |
| 管理端智能助手 | 查询实时待办、查看活动和闲置审核证据、按记录生成审核确认卡。支持公告草稿及管理资料问答 |
| 文档检索 | PDFBox 提取文本并按页切片。Embedding 服务使用 `bge-small-zh-v1.5` 的 ONNX 模型生成向量，Qdrant 检索相关切片，模型依据片段回答并附文档与页码 |
| 资料权限 | 公共资料、学生个人 PDF 和管理资料分别按文档范围与身份校验。工作台支持 PDF 预览、发布、撤回和重建索引 |
| 提示词与运行记录 | 工作台维护校园向导和资料问答的提示词版本，可切换生效版本并查看运行记录 |
| 学习辅助 | 智能对话支持 SSE 流式答复和历史会话。错题本支持 OCR 录入、整理、讲解、同类题和复习计划 |

可以在校园向导中输入「帮我发布活动：《校园读书会》」，打开草稿补齐地点和起止时间，再提交审核。管理端可查询待审记录并核对后确认，学生端可在「我的报名 → 我的发布」和消息中心查看结果。PDF 问答适用于可提取文字的 PDF，图片型扫描件需先做 OCR。

## 技术架构

```mermaid
flowchart LR
    Student[学生端 Vue 3 与 Three.js] -->|HTTP / SSE / WebSocket| Nginx[Nginx]
    Admin[管理端 Vue 3] -->|HTTP| Nginx
    Nginx --> API[Spring Boot]
    API --> DB[(MySQL)]
    API --> Redis[(Redis)]
    API --> Agent[校园向导与管理助手]
    Agent --> Model[DeepSeek 兼容模型接口]
    Agent -->|provider=python| RAG[Python 检索服务]
    RAG --> Embedding[BGE ONNX Embedding]
    RAG --> Qdrant[(Qdrant)]
    Agent -.provider=local 默认直连.-> Embedding
    Agent -.provider=local 默认直连.-> Qdrant
```

- **后端**使用 Java 21、Spring Boot、MyBatis-Plus、Sa-Token、BCrypt 和 Spring WebSocket。MySQL 保存业务记录、上传资源、文档切片和提示词版本，Redis 用于验证码、缓存与限流。
- **检索服务**使用 Python 3.11、FastAPI、PyMuPDF 和 Qdrant 客户端，只负责 PDF 解析、切片、向量化与向量检索；不直连 MySQL，切片正文仍由 Java 落库。
- **数据库访问**由 Mapper 层负责。常规增删改查使用 MyBatis-Plus，自定义 SQL 放在对应的 Mapper。Service 负责业务规则和事务。
- **前端**使用 Vue 3、Vite、Pinia、Vue Router、Element Plus 和 ECharts。Three.js 渲染校园场景，Tesseract.js 支持浏览器内的错题 OCR。
- **部署**使用 Docker Compose、Nginx 和多阶段构建。完整环境包含 MySQL、Redis、Spring Boot、两个 Web 端、Embedding、Qdrant 和可选的 Python 检索服务，Agent 表结构由一次性迁移任务初始化。

### Java + Python 双后端

业务后端保持单一写入口，Python 服务是只做检索的内部下游：不映射宿主机端口，只接受 Java 的
`X-Service-Token` 请求。Python 默认向 `campus_bge_small_onnx_v1_py` 写入，Java 向 `campus_bge_small_onnx_v1` 写入。两端使用同一模型、向量维度与余弦距离，查询时各自读取两个集合，按得分合并候选。Java 批量核验文档版本与可见范围。

| 能力 | Java | Python |
| --- | --- | --- |
| 上传、发布、撤回、权限、配额、审核流 | 负责 | — |
| 切片正文写入 MySQL | 唯一写入方 | — |
| PDF 解析、切片、向量化、向量检索 | 保留为降级路径 | 负责 |
| 提示词、答案生成、引用格式、Function Calling | 负责 | — |

默认使用 `CAMPUS_AGENT_RAG_PROVIDER=local`。以下开关在叠加 Python 服务时生效。

```bash
# 启用 Python 检索（.env 中需设置 CAMPUS_AI_SERVICE_TOKEN）
CAMPUS_AGENT_RAG_PROVIDER=python
CAMPUS_AGENT_RAG_FALLBACK=true

# 回退：改回 local 并重启 backend，无需数据迁移
```

开启降级时，Python 检索异常会触发 Java 直连查询。默认开启混合检索，Java 将向量候选与 MySQL 中文全文索引的候选按排名合并。向量查询失败且允许降级时，若有符合权限的关键词结果，可继续使用这些结果。升级时需要同时重建两个服务，并保持原集合名称。手动部署请参阅[部署说明](./部署说明.md)。早期架构与
历史验证见 [AI 检索服务双后端拆分方案](./文档/02-系统设计/AI检索服务双后端拆分方案.md)，
服务说明见 [web/ai-service/README.md](./web/ai-service/README.md)。

### 图片与 PDF 处理

- 学生端发布闲置、活动、失物和动态时使用图片资源 ID。原图在上传表中保留一份，业务表使用短地址。历史 Base64 图片仍可读取和编辑。
- 学生端 PDF 问答使用后台解析。上传后可切换会话，返回时自动查询进度。解析成功后，开启了 RAG 的环境会继续建索引。旧客户端和管理端仍支持同步上传。
- 升级涉及 Flyway V4 和 V5。参见[部署说明](./部署说明.md#数据库升级与首次安装)与[本机压测和检索验证](./tests/performance/README.md)。

## Docker 快速启动

需要 Git 和支持 `!override` 的 Docker Compose。首次构建会下载基础镜像、依赖和 Embedding 模型。以下以 Windows PowerShell 为例。

```powershell
git clone https://github.com/hongyucheng6258-glitch/Graduation-Project.git
Set-Location Graduation-Project

if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
notepad .env
```

| 配置项 | 填写内容 |
| --- | --- |
| `MYSQL_ROOT_PASSWORD`、`REDIS_PASSWORD` | 各自的本机密码，均为必填项 |
| `SIGNIN_SECRET` | 至少 16 字符的随机值；Sa-Token 会话不需要 JWT 签名密钥 |
| `AI_API_KEY` | 体验模型问答和生成时填写有效密钥，也可在管理端配置 |
| `AI_BASE_URL`、`AI_MODEL` | 模板使用 DeepSeek 和 `deepseek-chat`，可按服务配置调整 |
| `AI_PROVIDER` | 可选，模型协议：`auto`（默认，按 `AI_BASE_URL` 自动识别）、`openai`（OpenAI 兼容协议，如 DeepSeek）、`dashscope`（DashScope 原生协议，如通义千问 `qwen-plus`）；也可在管理端 `ai_config` 表写入 `provider` 键。对话调用底层由 Spring AI / Spring AI Alibaba 完成 |
| `STUDENT_PORT`、`ADMIN_PORT`、`BACKEND_PORT` | 建议设置为 `15173`、`15174`、`18080`。模板的后端端口是 `8080`，如沿用模板则使用 `8080` 检查后端 |
| `TRUSTED_ORIGINS` | 模板已含本机默认前端地址。修改端口或域名时同步更新 |
| `CAMPUS_AI_SERVICE_TOKEN` | 仅在叠加 Python 检索服务时必填，生成方式 `openssl rand -hex 32`；其余 `CAMPUS_AGENT_RAG_*` 保持模板默认即可 |

```powershell
$stack = @('-f', 'docker-compose.yml', '-f', 'docker-compose.agent.yml')
docker compose @stack up -d --build --wait
docker compose @stack ps -a
```

需要同时启动 Python 检索服务时，追加叠加文件（省略最后一项即为上面的基础部署，默认 `provider=local` 不启用新服务）：

```powershell
$stack = @('-f', 'docker-compose.yml', '-f', 'docker-compose.agent.yml', '-f', 'docker-compose.ai-service.yml')
docker compose @stack up -d --build --wait
```

已运行且完成数据库迁移登记的正式环境可执行 `bash scripts/deploy-backend.sh` 发布后端。数据库迁移、备份和回退步骤见 [部署说明](./部署说明.md#后端发布与回退)。

按上表建议端口启动后访问以下地址。`agent-migrate` 是一次性迁移任务，成功时显示 `Exited (0)`。

| 服务 | 地址 |
| --- | --- |
| 学生端 | [http://127.0.0.1:15173/](http://127.0.0.1:15173/) |
| 三维校园 | [http://127.0.0.1:15173/campus-3d](http://127.0.0.1:15173/campus-3d) |
| 管理端 | [http://127.0.0.1:15174/admin/](http://127.0.0.1:15174/admin/) |
| 后端就绪检查 | [http://127.0.0.1:18080/readyz](http://127.0.0.1:18080/readyz) |

### 初始化演示数据

完整 Compose 首次启动会初始化库表和本地初始管理员 `admin`，演示初始密码为 `admin123`，首次登录后应修改。学生可从前台注册，也可运行演示数据脚本生成学生账号 `CAMPUSDEMO01` 和业务样例。脚本生成的密码保存在指定的本机文件。演示 PDF 可在管理端「AI 配置 → 校园向导工作台」上传到公共知识库。 [演示数据导入说明](./docker/demo/README.md) · [演示 PDF](./docker/demo/knowledge/)

```powershell
docker compose @stack logs -f backend
docker compose @stack down
```

`down` 会保留数据卷。`down -v` 会移除 MySQL、Redis 和 Qdrant 的数据卷。环境变量、账号初始化、数据迁移和排错步骤见 [部署说明](./部署说明.md)。数据库备份目录和本机密钥由 Git 忽略。升级已有数据库时，全套 Compose 通过 `agent-migrate` 应用校园日程、候补与交接迁移。基础 Compose 的已有卷和手动部署需要先执行部署说明中的迁移脚本。

## 开发与测试

源码开发需要 Java 21、Maven、Node.js/npm、MySQL 和 Redis。本地 Vite 默认使用 `5173`、`5174`，代理到后端 `8080`。Java 服务的配置和 SQL 初始化见 [部署说明](./部署说明.md)。

### 在 IntelliJ IDEA 启动后端

1. 在仓库根目录执行 `bash scripts/dev-init.sh`。Windows 可在 Git Bash 中运行。脚本准备开发凭据、启动独立的 MySQL 和 Redis、执行数据库迁移并生成 `web/backend/.env.idea`。再次运行时沿用已有配置和数据卷。
2. 用 IDEA 打开 `web/backend`，等待 Maven 导入后，在右上角选择 **Campus Backend Local** 并运行。打开 [本地后端健康检查](http://127.0.0.1:18081/readyz)，应返回 `READY`。
3. 若 Mapper 的表名标红，在 IDEA 的 **数据库**窗口连接 `127.0.0.1:13306`，用户名用 `root`，密码从本机 `web/backend/.env.idea` 的 `MYSQL_PASSWORD` 读取。在 **Schemas（架构）** 中勾选开发库后刷新，默认库名为 `ai_campus_platform`。

联调前端时，在各自启动 Vite 的终端中设置 `CAMPUS_BACKEND_URL=http://127.0.0.1:18081`。用 PowerShell 时可执行 `$env:CAMPUS_BACKEND_URL = 'http://127.0.0.1:18081'`。

需要保留正式学生端、管理端和数据服务，并在 IDEA 中调试后端时，使用 [正式环境切换说明](./部署说明.md#正式环境切换到-idea-后端)。

### 前端与测试命令

```powershell
npm.cmd --prefix web/frontend/student ci
npm.cmd --prefix web/frontend/admin ci
npm.cmd --prefix tests/browser ci
npm.cmd --prefix tests/browser exec -- playwright install chromium

# 分别在两个终端运行
npm.cmd --prefix web/frontend/student run dev
npm.cmd --prefix web/frontend/admin run dev
```

```powershell
mvn -B -f web/backend/pom.xml test
$frontendTests = rg --files -g '*.test.mjs' web/frontend
$runnerTests = rg --files -g '*.test.cjs' tests/browser/e2e
node --test @frontendTests @runnerTests
```

如未安装 Ripgrep，可用 `Get-ChildItem -Recurse -File` 收集相同测试文件。浏览器测试默认使用 Playwright 配套的 Chromium，也可用 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` 指定本机浏览器。浏览器和业务验收在独立 Compose 环境运行，使用独立账号、端口和数据卷。

| 测试入口 | 用途 |
| --- | --- |
| [ocr.cjs](./tests/browser/e2e/ocr.cjs) | 上传错题图片，在仅允许本地请求的浏览器中检查离线文字识别 |
| [admin-workflows.cjs](./tests/browser/e2e/admin-workflows.cjs) | 隔离环境验证管理端登录、公告、审核、报表导出、举报、账号、找回申请、系统配置与 FAQ |
| [publication-pdf.cjs](./tests/browser/e2e/publication-pdf.cjs) | 隔离环境下验证四类图文发布、管理端预览、后台解析与失败重试 |
| [home-regression.cjs](./tests/browser/e2e/home-regression.cjs) | 在隔离环境验证首页请求与收藏、今日复习、主页重试、审核刷新、举报摘要 |
| [run-all.cjs](./tests/browser/e2e/run-all.cjs) | 登录、审核、活动、闲置、失物、社交、AI、3D 与并发等端到端回归 |
| [search-and-assistant-ui.cjs](./tests/browser/e2e/search-and-assistant-ui.cjs) | 搜索分页返回、分类重试、助手故障入口、动态图片与 WebGL 降级 |
| [campus-workflows.cjs](./tests/browser/e2e/campus-workflows.cjs) | 多账号浏览器验证候补顺延、发布者审批、闲置改约、提醒和双方交接 |
| [connected-campus.cjs](./tests/browser/e2e/connected-campus.cjs) | 课表与简报、双人打卡、报名卡和扫码、好友动态、互换、失物双向通知、地图与成效看板 |
| [campus-frames.cjs](./tests/browser/e2e/campus-frames.cjs) | 自动行走 30 秒，导出桌面视口与模拟触屏视口的帧间隔统计 |
| [activity-schedule.cjs](./tests/browser/e2e/activity-schedule.cjs) | 七天日程、普通报名与向导确认卡的冲突提示、提醒去重和状态过滤 |
| [agent-closure.cjs](./tests/browser/e2e/agent-closure.cjs) | 活动草稿、人工审核与通知，以及预约和重复确认 |
| [rag-eval.cjs](./tests/browser/e2e/rag-eval.cjs) | 公共资料、个人 PDF、管理资料、撤回与无依据问答评测 |

2026 年 11 月 12 日的端到端回归覆盖 20 类功能，146 项通过、0 项失败、0 项阻塞。另行通过校园日程与候补交接专项、双人实时画板、8 项 RAG 检查，以及主套件未执行的 AI 配额和未配置场景。后端 298 项通过、1 项按条件跳过，前端与测试运行器 104 项通过。[既有验收记录与答辩流程](./文档/04-测试与实验/分阶段验收与答辩演示.md)

## 项目结构

```text
web/backend/            Spring Boot、数据库迁移与后端测试
web/ai-service/         Python 检索服务（FastAPI、PDF 解析与向量检索）
web/frontend/student/   学生端、Three.js 校园和实时画板
web/frontend/admin/     管理后台和管理智能助手
web/frontend/shared/    两端共用的助手界面
docker/                 镜像配置、Nginx、Embedding 和演示数据
tests/browser/          Playwright 浏览器测试与业务回归
文档/                   需求、系统设计、数据字典、接口与验收材料
```

[工程文档目录](./文档/README.md) · [数据库设计与数据字典](./文档/02-系统设计/数据库设计与数据字典.md) · [接口说明](./文档/03-接口与实现/接口说明书.md)
