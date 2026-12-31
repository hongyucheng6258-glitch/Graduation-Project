# 梧桐校园 · 三维交互式智慧校园服务平台

梧桐校园把**厦门理工学院集美校区**的室外漫游与校园服务连在一起。学生可以从读书会详情查看活动地点、比对课表、报名，再沿三维地图走到图文信息中心。主办方负责审批和签到，管理员可以审核内容、处理举报、发布公告并导出报表。

[快速启动](#docker-快速启动) · [三维校园](#三维校园) · [学生端与管理端](#学生端与管理端) · [智能助手与 RAG](#智能助手与-rag) · [技术架构](#技术架构) · [开发与测试](#开发与测试) · [工程文档](./文档/README.md)

![网页版三维校园实测，西南大门前的第一人称视角，画面中可见小地图与漫游工具栏](./design-assets/xmut/previews/southwest-gate.jpg)

*学生端网页实测 · 西南大门。启动后可直接访问 [三维校园](http://127.0.0.1:15173/campus-3d)，无需登录或安装 Blender。*

## Docker 快速启动

准备 Git、Docker 和支持 `!override` 的 Docker Compose 2.24.4 或更高版本。以下命令使用 Windows PowerShell。首次构建需要下载基础镜像、应用依赖和向量模型。

### 1. 获取代码并配置本机环境

```powershell
git clone https://github.com/hongyucheng6258-glitch/Graduation-Project.git
Set-Location Graduation-Project

if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
notepad .env
```

在 [`.env.example`](./.env.example) 的本机副本 `.env` 中填写以下配置。保留已有环境的密码和数据卷，切勿提交 `.env`。

| 配置项 | 如何填写 |
| --- | --- |
| `MYSQL_ROOT_PASSWORD`、`REDIS_PASSWORD` | **必填**，分别设置数据库和缓存密码 |
| `SIGNIN_SECRET` | **必填**，至少 16 个字符的随机值，用于活动签到码签名 |
| `STUDENT_PORT`、`ADMIN_PORT`、`BACKEND_PORT` | 本文使用 `15173`、`15174`、`18080`。模板前两项已匹配，请将 `BACKEND_PORT=8080` 改为 `BACKEND_PORT=18080`，或按实际端口访问后端 |
| `TRUSTED_ORIGINS` | 模板已包含上述本机前端地址。更换前端端口或域名时同步修改 |
| `AI_API_KEY` | 模型问答与生成需要有效密钥，也可在管理端「AI 配置」中设置。浏览校园和普通业务无需配置模型密钥 |

### 2. 启动并检查服务

在仓库根目录执行。后续命令沿用同一个 PowerShell 窗口中的 `$stack`。

```powershell
$stack = @('-f', 'docker-compose.yml', '-f', 'docker-compose.agent.yml')
docker compose @stack config --quiet
docker compose @stack up -d --build --wait
docker compose @stack ps -a
```

| 入口 | 本机地址 | 第一次打开 |
| --- | --- | --- |
| 学生端 | [http://127.0.0.1:15173/](http://127.0.0.1:15173/) | 浏览门户，注册学生账号 |
| 三维校园 | [http://127.0.0.1:15173/campus-3d](http://127.0.0.1:15173/campus-3d) | 从西南大门出发，浏览器需支持 WebGL 2 |
| 管理端 | [http://127.0.0.1:15174/admin/](http://127.0.0.1:15174/admin/) | 进入管理员登录页，保留路径中的 `/admin/` |
| 后端 | [http://127.0.0.1:18080/readyz](http://127.0.0.1:18080/readyz) | 依赖就绪后返回 `{"status":"READY"}` |

**7 个常驻服务**包括学生端、管理端、Java 后端、MySQL、Redis、Embedding 和 Qdrant。`agent-migrate` 负责数据库升级，成功后显示 `Exited (0)`。若后端没有就绪，可运行 `docker compose @stack logs --tail 100 agent-migrate backend` 查看原因。暂停环境用 `docker compose @stack stop`，恢复用 `docker compose @stack start`。

### 3. 登录与演示数据

- **新建本地数据库**会初始化管理员 `admin`，初始密码为 `admin123`。首次登录后请修改密码。已有数据库沿用原账号。
- **学生端**可以自行注册。上述双文件部署不会自动填充校园业务样例。需要演示活动、预约、问答和画作时，按[演示数据说明](./docker/demo/README.md)导入。演示学生 `CAMPUSDEMO01` 的密码由脚本生成，保存在指定的本机文件中。
- **知识库**可在管理端「AI 配置 → 校园向导工作台」上传[演示 PDF](./docker/demo/knowledge/)，发布并等待索引就绪后再提问。

<details>
<summary>升级旧库、停止服务与回退</summary>

升级前先备份并验证可恢复性。完整部署通过 `agent-migrate` 按顺序应用脚本。[第 25 号迁移](./web/backend/src/main/resources/db/2026-12-31-repair-campus-copy.sql) 仅修复匹配旧默认值的同类练习模板和报名说明，保留管理员自定义内容。手工部署及仅使用基础 Compose 的旧库，请参阅[数据库升级与首次安装](./部署说明.md#数据库升级与首次安装)。

`docker compose @stack down` 移除容器并保留数据卷。附加 `-v` 会删除 MySQL、Redis 和 Qdrant 数据卷。已有环境更新后端时，参阅[后端发布与回退](./部署说明.md#后端发布与回退)。

</details>

## 三维校园

按 **M** 打开全校地图，搜索「校园大道」或「图文信息中心」，选择「距离优先」或「风景优先」，再点「自动行走」。地图可检索 **75 个地点**，也能切换到活动或失物招领图层。活动、失物、课表和交接安排中的已匹配地点可以直接跳转到室外路线。

| 三鉴湖 · 黄昏 | 三鉴湖 · 夜晚小雨 |
| --- | --- |
| ![黄昏时从三鉴湖畔看图文信息中心与水面倒影](./design-assets/xmut/previews/sanjian-lake-dusk.jpg) | ![同一机位夜间小雨下的建筑灯光与三鉴湖](./design-assets/xmut/previews/sanjian-lake-rain.jpg) |

两张图均来自网页版的同一机位。想复现这组画面，可在「游览 → 三鉴湖风光」到达湖边后结束游览，打开「环境」切换黄昏或夜晚小雨，按 **H** 隐藏界面。其余四条路线为新生入学之旅、教学科研之旅、校园生活之旅和全景航拍之旅。

| 操作 | 桌面端 | 触屏端 |
| --- | --- | --- |
| 移动与环视 | `WASD` 或方向键移动，拖动环视，`Shift` 加速，空格跳跃 | 左侧摇杆移动，右侧滑动环视 |
| 人物与视角 | `V` 切换第一、第三人称，第三人称下滚轮调节距离 | 在「人物」中切换视角、造型和镜头距离 |
| 导航与航拍 | `M` 打开地图，航拍时 `E` 上升、`Q` 下降 | 点小地图选地点，使用「航拍」控制飞行 |
| 摄影与画质 | `P` 摄影，`H` 隐藏界面，`Esc` 暂停或继续 | 使用「摄影」「环境」及暂停面板 |

**网页实时漫游**由 Three.js 渲染。仓库已包含 [Cycles 烘焙的光照资源](./web/frontend/student/public/models/xmut/cycles/)，场景按时间混合地面与建筑立面光照，并实时更新天气、湖面和人物。默认使用自动画质，也可选择流畅、高清、极致或电影级。摄影模式可设置焦距、曝光、对焦距离和背景虚化，保存照片、复制机位链接或确认发布动态。

**离线 Cycles 渲染**使用 Blender 工程，提供西南大门、三鉴湖、图文信息中心、林荫大道和校园鸟瞰五个机位。重建场景、渲染静帧或重新烘焙网页光照，请看 [Cycles 工程说明](./design-assets/xmut/cycles/README.md)。

校园按公开地图与实景资料近似重建，供室外漫游演示，实际入口以现场标识为准。布局数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，采用 ODbL 1.0。参见[建模依据、素材许可和测试说明](./design-assets/xmut/README.md)。

## 学生端与管理端

### 走通一场读书会

1. **发布活动**。学生在「校园活动」新建读书会，地点选择「图文信息中心」，填写活动时间、报名截止时间和人数上限，上传海报。提交后在「我的报名 → 我的发布」查看实际审核结果。
2. **审核与报名**。需要人工复核时，管理员在「内容审核」核对图文。审核通过后，另一位学生可以报名。若与日程重叠，页面会提示冲突，学生仍可选择继续。
3. **审批与候补**。待审批报名会预占名额，通过后不会重复扣减。取消或驳回后释放名额。满员时可加入候补，系统按顺序邀请递补，确认窗口最长 30 分钟，并受报名截止和活动开始时间限制。确认后仍需主办方审批。
4. **到场与签到**。已通过的学生可在日程中查看安排，活动开始前一小时内会收到站内提醒。支持相机扫码、相册识别和手动签到。管理端可导出报名和签到名单（XLSX）。

### 其他场景

| 场景 | 使用方式 |
| --- | --- |
| 校园日程 | 在「我的报名 → 校园日程」查看未来七天的课程、考试、活动、自习、交接、候补截止和待复习题数。点「请向导规划本周」查看简报与推荐 |
| 闲置互换 | 按分类和关键词找物品，查看交换意向及历史评价。预约后双方可确认或改约交接时间与地点，完成交接后互评 |
| 失物招领 | 登记寻物或拾物信息，按物品、时间、地点与首图配色匹配。双方收到通知后可提交申请、核实特征和确认领回 |
| 学习互助 | 发布学习搭子需求，邀请双人自习并打卡，参与互助问答与答案采纳，使用代码纠错和错题复习 |
| 动态与沟通 | 发布图文动态，浏览好友动态，点赞、评论、收藏、分享或举报。支持好友、私信、群聊、站内消息和公告 |
| 你画我猜 | 公开房或私密房轮流作画，画板和计分实时同步。公开房已结束的作品可进入画廊，私密房可下载 PNG 并保持私密 |
| 管理工作台 | 查看服务成效，管理用户、角色与密码找回，审核内容，处理举报，发布及下线公告，维护 AI 配置并查询操作日志 |
| 双端搜索 | 学生可搜索地点、公告、搭子、问答、活动、闲置、失物和动态。管理员可按学号、昵称、内容关键词或工单编号定位，返回搜索页时恢复页码与焦点 |

<details>
<summary>课表导入示例与页面截图</summary>

在「校园日程 → 添加日程 / 导入课表」中展开「批量导入课表」，上传 UTF-8 编码的 CSV 文件。每批 1 至 200 条，文件不超过 256 KB。把示例日期改成要导入的日期，类型填「课程」或「考试」，同一行的结束时间要晚于开始时间。

```csv
名称,日期,开始,结束,地点,类型
高等数学,2027-03-08,08:00,09:35,明理园三号楼,课程
大学物理,2027-03-10,14:00,15:30,精工园一号楼,考试
```

系统先显示预览，确认后才写入。重复导入相同安排不会再次新增，七天以后的安排可在课表管理中查看。

[日程页面](./文档/04-测试与实验/校园联动证据/agenda.png) · [向导简报](./文档/04-测试与实验/校园联动证据/guide.png) · [服务成效](./文档/04-测试与实验/校园联动证据/stats.png) · [校园联动验收](./文档/04-测试与实验/校园联动验收.md)

</details>

## 智能助手与 RAG

| 入口 | 可以尝试的操作 |
| --- | --- |
| 学生端 · 校园向导 | 输入「帮我发布一场校园读书会」，在草稿中补齐地点和时间。助手通过工具调用查询真实业务数据，发布、报名、预约等操作需要用户确认 |
| 学生端 · AI 学习 | 对话支持流式回复、首问标题和历史会话。数学公式由 KaTeX 排版。错题本支持本地 OCR、同类练习、复习计划、全部错题的薄弱点报告和勾选题目的复习提纲 |
| 管理端 · 管理助手 | 查询实时待办，查看活动或闲置的审核证据，核对后确认审核，生成公告草稿或查询内部资料 |
| 知识库与 PDF | 上传可选中文字的 PDF，等待解析与索引完成后提问，按引用打开原文页。公共资料、学生个人 PDF 和管理资料按身份与文档范围隔离 |

模型默认使用 `AI_PROVIDER=auto`、`AI_BASE_URL=https://api.deepseek.com` 和 `AI_MODEL=deepseek-chat`，也可指定 `openai` 兼容协议或 `dashscope` 原生协议。模型调用可能产生费用。管理端可维护提示词版本、查看运行记录、发布或撤回资料以及重建索引。

扫描版 PDF 需先做文字识别。错题图片中的指数等符号可在入库前校正。同类题自动核对可识别的选项或数值结论，无法可靠评分的开放题提供解析供自查。AI 草稿中的时间、地点与具体要求仍需发布人核实。

## 技术架构

```mermaid
flowchart LR
    Student["学生端 · Vue 3 / Three.js"] -->|HTTP / SSE / WebSocket| Web["Nginx"]
    Admin["管理端 · Vue 3"] --> Web
    Web --> Java["Spring Boot · 业务与权限"]
    Java --> DB[(MySQL)]
    Java --> Cache[(Redis)]
    Java --> LLM["模型 API"]
    Java -->|默认 local| Vector["Embedding / Qdrant"]
    Java -.->|可选 python| Py["FastAPI 检索服务"]
    Py --> Vector
```

- **前端**使用 Vue 3、Vite、Pinia、Vue Router、Element Plus 和 ECharts。Three.js 负责校园渲染，Tesseract.js 在浏览器中识别错题图片。
- **业务后端**使用 Java 21、Spring Boot、MyBatis-Plus、Sa-Token 和 Spring WebSocket。Java 负责权限、事务、业务写入和模型调用。MySQL 保存业务记录、上传资源、文档切片与提示词，Redis 用于验证码、缓存和限流。
- **文件处理**使用资源 ID 引用上传图片，兼容历史 Base64 图片。个人 PDF 支持后台解析，切换会话后可以继续查看进度。
- **默认检索**使用 `CAMPUS_AGENT_RAG_PROVIDER=local`。Java 通过 PDFBox 提取文本并按页切片，调用 BGE ONNX 服务将片段转为向量，再由 Qdrant 检索。混合检索会合并向量与 MySQL 中文全文索引的候选结果。

<details>
<summary>可选部署 · 启用 Python 检索服务</summary>

Python 服务使用 FastAPI 和 PyMuPDF，负责文档解析、切片、向量化和向量检索。它只接收 Java 发起的内部请求，不直接访问 MySQL。文档的版本与可见范围由 Java 核验。

在 `.env` 中设置 `CAMPUS_AGENT_RAG_PROVIDER=python`，为 `CAMPUS_AI_SERVICE_TOKEN` 填入随机值，可用 `openssl rand -hex 32` 生成。随后叠加第三个 Compose 文件。

```powershell
$stack = @('-f', 'docker-compose.yml', '-f', 'docker-compose.agent.yml', '-f', 'docker-compose.ai-service.yml')
docker compose @stack config --quiet
docker compose @stack up -d --build --wait
```

默认开启 `CAMPUS_AGENT_RAG_FALLBACK=true`。Python 检索失败时可回退到 Java 直接查询。两个服务分别写入自己的向量集合，查询时合并候选。切回 Java 时将 `CAMPUS_AGENT_RAG_PROVIDER` 改回 `local` 并按上面的配置重新创建后端容器，无需迁移向量数据。

[检索服务说明](./web/ai-service/README.md) · [双后端拆分方案](./文档/02-系统设计/AI检索服务双后端拆分方案.md) · [部署与检索切换](./部署说明.md#双后端检索切换)

</details>

## 开发与测试

### 本地开发

以下命令在仓库根目录执行，使用 Java 21、Maven、Node.js 24 和 npm。开发服务还需要 MySQL 和 Redis。仅通过 Docker 运行项目可跳过本节。

1. **准备后端**。在 Git Bash 中执行 `bash scripts/dev-init.sh`，创建独立的开发数据库、缓存和 `web/backend/.env.idea`。用 IntelliJ IDEA 打开 `web/backend`，选择 **Campus Backend Local** 运行，检查 [http://127.0.0.1:18081/readyz](http://127.0.0.1:18081/readyz)。详见 [IDEA 本地运行](./部署说明.md#intellij-idea-本地运行)。如需复用已部署的前端和数据服务，参阅[切换到 IDEA 后端](./部署说明.md#正式环境切换到-idea-后端)。
2. **安装依赖**。在 PowerShell 中运行以下命令。

```powershell
npm.cmd --prefix web/frontend/student ci
npm.cmd --prefix web/frontend/admin ci
npm.cmd --prefix tests/browser ci
npm.cmd --prefix tests/browser exec -- playwright install chromium
```

3. **启动前端**。在两个终端分别运行下列两组命令。Vite 默认使用 `5173` 和 `5174`，未设置 `CAMPUS_BACKEND_URL` 时代理到 `8080`。若连接本文的 Docker 后端，将下面的 `18081` 换为 `18080`。

```powershell
# 终端一，学生端
$env:CAMPUS_BACKEND_URL = 'http://127.0.0.1:18081'
npm.cmd --prefix web/frontend/student run dev

# 终端二，管理端
$env:CAMPUS_BACKEND_URL = 'http://127.0.0.1:18081'
npm.cmd --prefix web/frontend/admin run dev
```

### 自动化测试

```powershell
mvn -B -f web/backend/pom.xml test
npm.cmd --prefix web/frontend/student test
npm.cmd --prefix web/frontend/admin test
npm.cmd --prefix tests/browser test
```

最后一条只检查测试运行器。**完整业务回归会创建账号、提交内容并修改测试配置**，应单独准备隔离环境。按[测试环境说明](./部署说明.md#七测试)配置测试专用地址、账号、演示数据和模型服务。运行器读取 `E2E_BACKEND_URL`、`E2E_STUDENT_WEB_URL`、`E2E_ADMIN_WEB_URL`，可用最多六位数字的 `E2E_RUN_ID` 区分不同批次。

[完整回归入口](./tests/browser/e2e/run-all.cjs) 为 `node tests/browser/e2e/run-all.cjs`。第 16 类包含无模型配置时的错误处理，需另设 `E2E_AI_UNCONFIGURED_URL`，指向同一隔离环境中未配置模型密钥的后端实例。

### 验收快照

下表记录 2027 年 1 月 1 日完成的回归，对应提交 [`68c869b`](https://github.com/hongyucheng6258-glitch/Graduation-Project/commit/68c869b7ad40126303673a83c4ed3161da9180e9)。各组覆盖范围有交叉，分别统计。

| 范围 | 结果 | 覆盖内容 |
| --- | --- | --- |
| 浏览器与接口混合回归 | 150 / 150 | 20 类业务，含审核、报名签到、闲置预约、学习、社区、AI、3D 和并发操作 |
| 专项回归 | 15 / 15 组 | 10 组业务与助手专项、5 组三维校园专项，含 8 项知识库检查 |
| 页面巡检 | 57 / 57 | 学生端 33 个、管理端 21 个、访客 3 个入口，检查跳转、正文、页面异常及横向溢出 |
| 后端测试 | 385 / 385 | 含按条件启用的数据库、缓存、检索与模型集成测试。缺少依赖时部分测试会跳过 |
| 前端与运行器 | 学生端 272，管理端 26，运行器 11，均通过 | 页面逻辑、数学排版、状态更新、场景行为与测试工具 |

手机宽度、触摸和摄像头输入由浏览器模拟。上述结果未覆盖真机扫码、短信实际送达、物理断网恢复、大规模压力或完整权限审计。

<details>
<summary>按场景查找专项脚本</summary>

| 场景 | 测试入口 |
| --- | --- |
| 业务联动 | [候补与闲置交接](./tests/browser/e2e/campus-workflows.cjs) · [校园日程与提醒](./tests/browser/e2e/activity-schedule.cjs) · [扫码、自习和跨模块联动](./tests/browser/e2e/connected-campus.cjs) |
| 管理与发布 | [管理端工作流](./tests/browser/e2e/admin-workflows.cjs) · [图文发布与 PDF](./tests/browser/e2e/publication-pdf.cjs) · [首页与状态刷新](./tests/browser/e2e/home-regression.cjs) |
| 搜索与学习 | [搜索和助手降级](./tests/browser/e2e/search-and-assistant-ui.cjs) · [错题 OCR](./tests/browser/e2e/ocr.cjs) · [向导操作确认](./tests/browser/e2e/agent-closure.cjs) · [知识库评测](./tests/browser/e2e/rag-eval.cjs) |
| 三维校园 | [人物与触摸](./tests/browser/system-campus-walker.cjs) · [室外通行](./tests/browser/system-campus-outdoors.cjs) · [天气](./tests/browser/system-campus-weather.cjs) · [导航与摄影](./tests/browser/system-campus-experiences.cjs) · [异常恢复](./tests/browser/system-campus-exploration.cjs) |

另见[漫游帧间隔采样](./tests/browser/e2e/campus-frames.cjs)、[本机压测与检索验证](./tests/performance/README.md)和[分阶段验收与答辩演示](./文档/04-测试与实验/分阶段验收与答辩演示.md)。

</details>

## 项目结构

```text
web/backend/                Spring Boot、数据库迁移与后端测试
web/ai-service/             可选 Python 检索服务
web/frontend/student/       学生端、Three.js 校园和实时画板
web/frontend/admin/         管理后台和管理助手
web/frontend/shared/        双端共用界面及活动时间逻辑
design-assets/xmut/         校园建模、Cycles 工程脚本和网页预览
docker/                     镜像配置、Nginx、Embedding、迁移与演示数据
scripts/                    本地开发与发布脚本
tests/browser/              Playwright 和业务回归
tests/performance/          性能与检索实验
文档/                       需求、系统设计、数据字典、接口与验收材料
```

[部署说明](./部署说明.md) · [工程文档目录](./文档/README.md) · [数据库设计与数据字典](./文档/02-系统设计/数据库设计与数据字典.md) · [接口说明](./文档/03-接口与实现/接口说明书.md)
