# RAG 分片策略优化方案

版本：v1.0 ｜ 日期：2026-12-10 ｜ 状态：方案评审，未实施
范围：公共知识库、管理资料、学生个人 PDF 的上传、解析、分片、索引、检索与回答
目标：管理员可为每份文档选择并预览分片策略，大模型可参与推荐，最终用评测指标选出“这份文档的最佳策略”，让回答更准、引用更实、幻觉更少

---

## 0. 结论先行

1. **现在的分片只有一种切法**：部署值是每页 400 字符、重叠 80 字符，代码默认 640、允许范围 160～640。页与页之间不连续，标题、条款、表格、问答结构全部被拍平成普通段落。
2. **“答不准”不只怪分片**：检索是纯向量 top15、固定阈值 0.40、取前 5 条，没有关键词召回、没有重排、没有父子块、没有分数排序；回答阶段只把纯文本喂给模型，不带文件名、页码、标题路径。分片与检索各贡献一半问题。
3. **建议做四件事**：① 策略注册表 + 与正式索引同源的预览；② 文档画像 + LLM 推荐 + 规则兜底；③ 20～30 题的小评测闭环，用 Hit@5、忠实度、引用支撑率、拒答准确率选策略；④ 检索侧 hybrid + rerank + 父子块，回答侧引用校验。
4. **分期落地**：P0 预览与 3 种基础策略（约 5～7 天）；P1 父子块、问答对、表格感知、LLM 推荐（约 5～7 天）；P2 评测闭环与检索增强（约 5～8 天）。时间紧时只做 P0 + 轻量 LLM 推荐，也能形成完整演示闭环。
5. **默认策略保持现状**：老文档 `strategy_id` 为空按 `fixed` 处理，不批量重建；新策略只在新上传或管理员主动重建时生效。所有新接口挂在开关后面，出问题可整体关闭。

---

## 1. 现状：一条能跑通、但只有一种切法的链路

### 1.1 全链路

```mermaid
flowchart LR
    A[管理端上传 PDF] --> B[pdf_document<br/>Base64 原文 + 全文 text_content]
    B --> C[kb_document + kb_index_job]
    C --> D[PdfChunker<br/>逐页固定窗口]
    D --> E[Embedding<br/>bge-small-zh-v1.5-onnx]
    E --> F[Qdrant<br/>campus_bge_small_onnx_v1]
    G[用户提问] --> H[Embedding]
    H --> I[Qdrant top15 / 阈值 0.40]
    I --> J[MySQL kb_chunk<br/>校验 active_version + 权限]
    J --> K[最多 5 条 Evidence]
    K --> L[LLM 输出 JSON answer + sources]
    L --> M[校验 sources 下标 + verifyVersion]
```

关键事实：

- 管理端上传接口是 `POST /api/admin/ai/agent/knowledge`，最终调用 `PdfServiceImpl.upload()`：只接受 `.pdf`、不超过 20MB，把整份 PDF 以 Base64 存进 `pdf_document.file_url`，再用 PDFBox 提取全文存进 `text_content`。
- 索引是异步的：`kb_index_job` 由 `@Scheduled(fixedDelay = 1200)` 轮询，`claim()` 用 `FOR UPDATE` 锁任务，最多重试 3 次、20 分钟租约；分两阶段发布 `publishDocument(version)` 和 `cleanVersion(oldVersion)`，保证检索只看到已发布版本。
- 分片器 `PdfChunker` 逐页调用 `PDFTextStripper`，`\s+` 折叠成空格，优先在 `。` 或空格断句，断点必须超过段长一半；处理了 surrogate pair；超过 200 页或 500 段直接报错。
- 部署时 `docker-compose.agent.yml` 把 `CAMPUS_AGENT_RAG_CHUNK_CHARS` 设为 `400`，`CAMPUS_AGENT_RAG_QUERY_CHARS` 也设为 `400`；代码里的默认值分别是 640 和 2200。
- 向量模型是 `bge-small-zh-v1.5-onnx`，512 维，**最大 512 token**；`docker/embedding/server.py` 对超长文本直接抛 `Text exceeds 512 tokens`，而且只检查一个 batch 的第一条。
- 检索侧 `KnowledgeVectorClient.search()` 写死 `limit=15`、`score_threshold=minScore`（部署 0.40），只把 point id 返回给 Java，**分数被丢弃**；`KnowledgeServiceImpl.retrieve()` 逐个 `findEvidence`，凑满 5 条就停。
- 回答侧 `KnowledgeAnswerServiceImpl.compose()` 只传 `number + text` 给模型，system 要求只输出 `{"answer":"...","sources":[1]}`，资料不够输出空；模型返回后校验 sources 是合法下标，再逐个 `verifyVersion`，资料在回答期间更新则拒绝回答。
- 管理端 UI 在 `AgentWorkspace.vue` 的“公共知识库”页签：`el-upload` 选 PDF 后直接上传并发布，表格只有“资料名称 / 状态 / 操作（预览 PDF、重建索引、撤回）”，没有任何分片参数或预览入口。
- 已有一套 8 项 RAG 验收（`tests/browser/e2e/rag-eval.cjs`），覆盖公共资料、个人 PDF、管理资料、越权、撤回、无答案问题，用固定事实断言回答与引用。这是现成的回归基线，但它只测“能不能答对”，不测“检索排得准不准”。

### 1.2 参数对照

| 项 | 代码默认 | 部署值 | 说明 |
| --- | ---: | ---: | --- |
| 分片长度 | 640 字符 | **400 字符** | `PdfChunker` 构造校验 160～640 |
| 重叠长度 | 80 字符 | 80 字符 | 固定值，不随块长变化 |
| 单文档页数上限 | 200 页 | 200 页 | 超出直接拒绝 |
| 单文档分片上限 | 500 段 | 500 段 | 超出报“文本过长，请拆分后上传” |
| 向量模型 | bge-small-zh-v1.5-onnx | 同左 | 512 维 |
| 单条向量 token 上限 | 512 | 512 | 超限抛异常；批量只查第一条 |
| 检索 topK | 15 | 15 | 纯 dense |
| 相似度阈值 | 0.40 | 0.40 | 固定值，未按策略/模型校准 |
| 送入模型的证据数 | 5 | 5 | 硬编码 |
| 查询字符上限 | 2200 | **400** | 长问题会被截断 |
| FAQ 直出阈值 | 0.80 / margin 0.03 | 同左 | 独立集合，不走文档 RAG |

### 1.3 已经做得好的地方（不要推翻）

- **版本化发布**：`active_version` + 两阶段发布 + 旧版本清理，是策略预览、影子评测、灰度重建可以直接复用的基础设施。
- **MySQL 是正文唯一真源**：Qdrant 只存 id 和少量 payload，正文从 `kb_chunk` 读，避免双写漂移。
- **引用与版本校验**：sources 下标校验、回答期间版本变化拒绝，都是降低“引用错资料”的有效防线。
- **FAQ 直出**：高频标准问题走独立集合，阈值 0.80，命中后不经过文档 RAG，精度优先，这个思路可以继续扩展。
- **双语言分片对齐意识**：`ai-service/app/pdf_chunker.py` 明确要求与 Java 逐条对齐，并有跨语言比对脚本；说明团队已经意识到两套实现会漂移。

---

## 2. 问题清单：幻觉从哪里来

按“对答准的影响”排序，而不是按代码模块排序。

| # | 问题 | 代码事实 | 造成的现象 | 优先级 |
| --- | --- | --- | --- | --- |
| 1 | 页内固定窗口，跨页即断 | `PdfChunker` 外层按 page 循环，每页独立切 | 一个问题的前提在上一页、结论在下一页时，任一块都不完整 | P0 |
| 2 | 没有标题/条款结构 | 只保留 `page + text`，没有 heading_path | 检索到“第三条”却不知道属于哪一章；模型缺上下文 | P0 |
| 3 | 块长不看 token | 按 UTF-16 字符数切，embedding 按 token 硬限制 512 | 中文密集文本可能超限，索引失败或向量异常 | P0 |
| 4 | 500 段硬上限 | `MAX_PARTS=500` | 小分片策略在长文档上直接失败，“自由选择”被卡死 | P0 |
| 5 | 表格被拍平 | PDFBox 纯文本提取，无表格结构 | 金额、时间、房号、条款序号错位，答案数字错 | P1 |
| 6 | 问答对没有专门处理 | 问答格式被当普通段落切 | 问题和答案被切到两块，检索命中问题却拿不到答案 | P1 |
| 7 | 纯 dense 检索 | 只走向量，无关键词召回 | 学号、房间号、专有名词、缩写召回差 | P2 |
| 8 | 无重排、分数被丢弃 | top15 只回 id，取前 5 不排序 | 噪声块挤掉正确块，阈值无法按查询校准 | P2 |
| 9 | 无父子/邻居扩展 | 命中 300 字就只给 300 字 | 片段缺前提、缺结论，模型自行补全 | P1 |
| 10 | 查询被截断 | 部署 `QUERY_CHARS=400` | 长问题、带背景的追问语义漂移 | P1 |
| 11 | 没有评测 | 只有 8 项事实断言，无检索指标 | 无法判断哪种策略“最佳”，调参靠感觉 | P2 |
| 12 | Java/Python 双分片 | 两套 `pdf_chunker` 靠注释和比对脚本保持一致 | 新增策略要改两遍，预览与线上可能不一致 | P1 |
| 13 | embedding 批量只查第一条 | `if len(encoded[0].ids) > 512` | 批内后续超长文本漏检，偶发索引失败 | P0（顺手修） |
| 14 | 检索不按版本过滤 | Qdrant filter 只有 doc_id/scope/owner，没有 version | 重建期间新旧版本共存，旧 id 被 MySQL 丢掉，召回变少 | P2 |

> 结论：**只改分片，最多解决第 1、2、3、4、5、6 条；第 7～11 条不解决，幻觉仍会稳定存在。** 所以方案必须把“分片、检索、回答、评测”当成一个闭环，而不是只做一个上传弹窗。

---

## 3. 目标、非目标与验收口径

### 3.1 目标

1. 管理员上传 PDF 后，能在发布前看到**真实切片结果**：块数、每块页码、标题路径、字符/token 数、告警。
2. 管理员能在 2～4 种策略之间切换、并排比较，选择“这份文档最合适”的策略，而不是全局一刀切。
3. 大模型能基于文档画像和抽样文本给出 1～2 个推荐策略、理由和风险，但**只推荐、不自动发布**。
4. 能用一套小评测证明“换策略后检索更准、回答更忠实”，而不是只凭预览观感。
5. 回答侧做到：有据可查、引用可点、资料不足敢拒答；分片元数据进入提示词，减少模型自行补全。

### 3.2 非目标

- 不做 OCR，不处理扫描件（现有 `status=2` 拒绝逻辑保留）。
- 不训练、不微调 embedding 或生成模型。
- 不新增向量库，不替换 Qdrant。
- 不做通用文档管理系统；DOCX/Markdown 是否支持，作为待确认项（见第 14 节）。
- 不让 LLM 直接生成全文切片边界（成本高、慢、不可复现），语义分片只用 embedding 变点。
- 不自动发布 LLM 推荐的策略，不做“一键全库换策略”。

### 3.3 验收口径（建议值，先用现状测 baseline 再定）

| 指标 | 建议目标 | 说明 |
| --- | --- | --- |
| 检索 Hit@5 | baseline + 10 个百分点（相对提升） | 20～30 题人工校对集 |
| MRR@10 | 不低于 baseline | 正确块排得越前越好 |
| 忠实度 Faithfulness | ≥ 0.90 | 答案断言被证据支持的比例 |
| 引用支撑率 | ≥ 0.90 | 每条引用确实支撑对应结论 |
| 拒答准确率 | ≥ 0.85 | 不可回答问题拒答、可回答问题不误拒 |
| 预览 p95 | ≤ 3 秒 / 100 页 | 解析结果缓存后 |
| 回答 p95 | baseline + ≤ 300ms | 不含离线评测 |
| 现有 8 项 RAG 验收 | 全部通过 | 零回归 |

---

## 4. 总体设计

### 4.1 分层

```text
┌──────────────────────────────────────────────────────────────┐
│ 管理端：上传 → 文档画像 → 选策略/参数 → 预览 → 对比 → 发布   │
│         └─────────────── LLM 推荐（只建议） ───────────────┘ │
├──────────────────────────────────────────────────────────────┤
│ 策略层：StrategyRegistry                                     │
│   fixed / sentence / heading / parent-child / qa-pair /      │
│   table-aware / semantic（可选）                              │
├──────────────────────────────────────────────────────────────┤
│ 解析层：DocumentParser → ParsedDoc(pages, blocks, outline)   │
│   PDFBox（现有）→ 保留字号/坐标/分页；P1 可接 PyMuPDF 表格   │
├──────────────────────────────────────────────────────────────┤
│ 索引层：与预览共用 split() → token 兜底 → embed → Qdrant     │
│   版本化发布、失败重试、旧版本清理（现有机制复用）           │
├──────────────────────────────────────────────────────────────┤
│ 检索层：dense + 关键词 → RRF → rerank → 父子/邻居 → 5 条     │
├──────────────────────────────────────────────────────────────┤
│ 回答层：证据带文件名/页码/标题 → 断言级引用 → 忠实度校验     │
└──────────────────────────────────────────────────────────────┘
```

### 4.2 五条原则

1. **预览与索引必须同源**：预览和正式索引调用同一个 `ChunkStrategy.split()`、同一个 `DocumentParser`、同一套 token 兜底。禁止预览用一套、索引用另一套，否则“预览好看、上线变样”。
2. **策略是一等公民**：策略 id、参数、版本随文档落库；重建索引默认复现原策略，管理员显式改才变。
3. **字符为主、token 兜底**：UI 用字符表达（管理员易懂），但每个块在入库/向量化前做 token 校验，超限自动二次切分并记录告警。
4. **默认不变、增量启用**：老文档 `strategy_id` 为空按 `fixed` 处理；新功能开关默认关闭；任何策略都能一键回退到 `fixed`。
5. **推荐可解释、评测可复现**：LLM 推荐必须给出理由、风险和置信度；评测必须固定题目、固定模型参数、可重复运行。

---

## 5. 分片策略族

### 5.1 统一块模型

所有策略输出同一种结构，后续索引、预览、评测、检索都用它：

```java
record DraftChunk(
    int index,              // 文档内顺序，从 0 开始
    int pageStart,          // 起始页，1-based
    int pageEnd,            // 结束页；跨页块必须填
    String headingPath,     // "第二章 报到 > 2.1 现场签到"，可为空
    String sectionKey,      // 章节稳定标识，评测 gold 对齐用
    String type,            // paragraph / heading / table / qa / list
    String text,
    int charCount,
    Integer tokenCount,     // 预览时由 tokenizer 填充；索引时必须填
    String parentId         // 父子策略的子块指向父块，其他为 null
) {}
```

`DraftChunk` 是预览、索引、评测的共同契约。预览接口返回它；索引时把它落成 `kb_chunk`；评测时用 `sectionKey` 判断命中。

### 5.2 七种策略

| 策略 | 切法 | 适用文档 | 不适用 | 主要参数 | 风险 |
| --- | --- | --- | --- | --- | --- |
| `fixed` | 现有固定窗口，逐页切，优先句号/空格断句 | 通知、短公告、结构混乱的 PDF | 长手册、条款、表格 | 目标字符、重叠字符、是否跨页 | 跨页断语义；块内多主题 |
| `sentence` | 先按句切，再聚合到目标长度；不切断句子 | 叙述型手册、说明文、邮件 | 表格、条款编号密集 | 目标字符、最大句数、重叠句数 | 块数偏多；长句仍可能超限 |
| `heading` | 按 PDF 大纲/字号/编号识别章节，章节内再按句聚合 | 学生手册、规章制度、实验指导 | 无标题的扫描件、纯段落 | 标题最大层级、章节最大字符、章节内是否再切 | 标题识别错误会放大；跨页章节要合并 |
| `parent-child` | 父块=章节（800～1500 字），子块=段落（200～350 字）；检索子块，喂模型父块 | 长手册、条款、需要上下文的问题 | 短通知、问答对 | 父/子目标字符、子块重叠 | 行数增加；父块去重要做 |
| `qa-pair` | 识别“问：…答：…”/“Q:…A:…”/两列表格，一问一答为一块 | FAQ、办事问答、客服手册 | 纯叙述、条款 | 问/答最大长度、是否保留原格式 | 识别不全；答案跨页 |
| `table-aware` | 表格整表为一块；超长按行切且每块重复表头 | 课程表、收费标准、宿舍分配、实验数据 | 无表格或表格是图片 | 单表最大行数、是否按行切、表头行数 | PDF 表格识别成本高；合并单元格 |
| `semantic` | 句子 embedding，相邻相似度低于阈值处断开 | 无标题的连贯长文、演讲稿 | 短文档、表格、条款 | 相似度阈值、最小/最大块 | 成本高、结果不稳定，放 P2 可选 |

#### 5.2.1 `fixed`（保底，不删）

保留现有实现作为默认与回退。改动点只有两个：

- 支持跨页：把整份文档的页文本拼成带页标记的流，再切；或者允许 `pageStart/pageEnd`。P0 先做“页内切 + 跨页合并短尾”，不改变默认行为。
- 参数范围从 160～640 放宽到 120～1200，但受 token 兜底约束；`fixed` 默认仍 400/80。

#### 5.2.2 `sentence`

实现要点：

- 中文断句用 `。！？；` + 换行；英文用 `.?!` + 空格；避免在数字小数点、缩写、编号（`1.2`）处误断。
- 先切句，再贪心聚合到 `targetChars`；相邻块可重叠 1～2 句，而不是固定 80 字符。
- 如果一个句子本身超过 `maxTokens`，再按逗号/分号二次切，并标记 `TOKEN_OVERFLOW` 告警。

适合：没有明显标题、但句子边界清晰的手册。

#### 5.2.3 `heading`

三层识别，逐层降级：

1. **PDF 大纲**：`PDDocument.getDocumentCatalog().getDocumentOutline()`，最可靠；有则直接用。
2. **字号/加粗**：自定义 `PDFTextStripper`，在 `writeString` 里记录字号、字体、坐标；字号大于正文中位数 1.15 倍、长度 < 60 字、行尾无句号，判为标题。
3. **编号正则**：`第[一二三四五六七八九十百]+[章节条]`、`^[一二三四五六七八九十]+、`、`^\d+(\.\d+){0,3}\s`、`^附录[A-Z]?`。

识别后：

- 构建 `headingPath`，例如 `第二章 报到 > 2.1 现场签到`。
- 章节长度 ≤ `maxSectionChars`（建议 1200）则整章一块；超过则章节内按 `sentence` 切，所有子块继承 `headingPath` 和 `sectionKey`。
- 跨页章节合并，`pageStart/pageEnd` 记录区间。
- 如果一页都没识别到标题，返回空列表并给出 `NO_HEADING_DETECTED`，UI 建议改用 `sentence` 或 `fixed`，不要硬切。

#### 5.2.4 `parent-child`

- 父块按 `heading` 或 `sentence` 生成，目标 1000 字，最大 1500 字；父块 `type=section`，`parentId=null`。
- 子块在父块内按 250 字、重叠 50 字切；子块 `parentId=父块 id`，`pageStart/pageEnd` 取实际页。
- 入库时父块、子块都写 `kb_chunk`；Qdrant 只索引子块（父块不向量化，或向量化但不检索）。
- 检索命中子块后，Java 用 `parentId` 批量取父块正文，去重后喂模型；引用仍用子块页码，保证页码精确。
- 优点：子块检索粒度细，父块上下文完整；缺点：行数约 2～3 倍，`MAX_PARTS` 要按“子块数”单独放宽。

#### 5.2.5 `qa-pair`

- 正则/版面识别：
  - `问[:：]\s*(.+?)\s*答[:：]\s*(.+)`，跨行用 DOTALL。
  - `Q[:：]\s*(.+?)\s*A[:：]\s*(.+)`。
  - 两列表格，表头含“问题/答案”“事项/办理方式”。
- 每对输出 `type=qa`，`text` 保留“问 + 答”完整结构，不要只留答案。
- 识别到的问答对可以**额外**生成 FAQ 候选（管理员确认后写入现有 FAQ 表），让高频问题走 0.80 阈值的直出通道；不自动写。

#### 5.2.6 `table-aware`

- P1 用 PyMuPDF 的 `page.find_tables()` 或 `pdfplumber` 抽表格，输出 `type=table`。
- 整表 ≤ `maxTableRows`（建议 40 行）则整表一块，`text` 用 Markdown 表格表示，保留表头。
- 超长表按行切，每块重复表头；块与块之间重叠 1 行。
- 表格前后各保留 1～2 句说明文字，避免“表 3 收费标准”与表格分离。
- 风险：PDF 表格线缺失、合并单元格；识别失败时降级为 `fixed` 并提示。

#### 5.2.7 `semantic`（可选，P2）

- 句子级 embedding，计算相邻句余弦相似度；低于阈值（如 0.65）或低于窗口内 20% 分位处断开。
- 成本：一份 100 页文档要做几百次 embedding，预览等待明显；只建议对“无标题、纯叙述、页数 < 50”的文档开放。
- 结果不稳定，必须缓存并按文档 hash 复用；不作为默认。

### 5.3 参数与 token 安全

统一参数（不同策略取子集）：

```json
{
  "targetChars": 360,
  "maxChars": 480,
  "overlapChars": 60,
  "targetTokens": 420,
  "maxTokens": 480,
  "maxSectionChars": 1200,
  "crossPage": true,
  "stripRepeatedHeaders": true,
  "minChunkChars": 80
}
```

约束：

1. **token 优先**：`bge-small-zh` 上限 512，建议 `maxTokens=480` 留余量；中文按 1.0～1.3 字符/token 估算，360～400 字符是安全区，超过 420 字符必须用 tokenizer 校验。
2. **重叠按比例**：`overlapChars = targetChars × 10%～20%`，不再固定 80；160 字块配 80 重叠会浪费 50%。
3. **超限二次切**：任何块 token 超 `maxTokens`，按句号/逗号/空格二次切，直到满足；仍超限则截断并记 `TOKEN_OVERFLOW`，不允许把超长文本直接送 embedding。
4. **最大段数**：`MAX_PARTS` 从 500 提到 2000（或按 token 总预算控制），父子策略按子块计数；超过时返回明确错误，提示“换大块策略或拆分文档”。
5. **页眉页脚**：统计在 > 50% 页面重复出现的短行（页码、校名、文件名），从块首尾剥离；否则每块都带“梧桐大学教务处 第 X 页”，既浪费 token 又污染检索。
6. **空白页/目录页**：目录页可以保留（有助于标题识别），但纯空白页不生成块；页覆盖率要统计，防止漏页。

### 5.4 结构识别与解析器

P0 不重写 PDFBox 解析，只做两件事：

- 把 `PdfChunker.split()` 拆成 `DocumentParser.parse(bytes) -> ParsedDoc` 和 `ChunkStrategy.split(ParsedDoc, params)`。
- `ParsedDoc` 至少包含：`pages[{pageNo, text, blocks}]`、`outline`、`pageCount`、`charCount`、`language`。`blocks` 可以先只有段落，标题识别用正则 + 简单字号。

P1 再接 PyMuPDF：

- 优势：`find_tables()`、更细的 block 坐标、更好的多栏排序。
- 接入方式：Java 调 Python `/internal/rag/parse` 返回 `ParsedDoc` JSON；或者 Python 只做表格/版面，Java 合并。不要让 Python 再负责一套完整分片。
- 风险：多栏 PDF 的阅读顺序；扫描件仍然是图片，直接拒绝。

### 5.5 策略选择建议（给管理员的默认认知）

| 文档特征 | 首选 | 备选 | 不推荐 |
| --- | --- | --- | --- |
| 有目录/多级标题/条款编号 | `heading` | `parent-child` | `fixed` |
| 纯叙述、句子完整、无标题 | `sentence` | `parent-child` | `table-aware` |
| 问答/FAQ/办事指南 | `qa-pair` | `heading` | `semantic` |
| 表格多、数字多 | `table-aware` | `heading` | `sentence` |
| 短通知/公告（< 10 页） | `fixed` | `sentence` | `parent-child` |
| 长手册、问题需要跨段 | `parent-child` | `heading` | `fixed` |
| 无标题长文、页数少 | `semantic`（可选） | `sentence` | `qa-pair` |

这张表同时作为 LLM 推荐失败时的规则兜底。

---

## 6. 管理员预览与选择

### 6.1 三步流程

```text
① 上传 PDF
   ↓ 解析一次，缓存 ParsedDoc（按 pdfId + 内容 hash）
② 选策略 / 调参数 / 让 AI 推荐
   ↓ 每次预览只跑分片，不向量化、不写 kb_chunk
③ 看预览指标 + 抽样 + 并排对比
   ↓ 可选：跑 12～20 题小评测（异步）
④ 发布并索引（同一套 split + token 兜底）
```

关键：**预览不写库、不调 embedding**，所以可以在 1～3 秒内返回；只有“发布”才创建 `kb_document` 和索引任务。

### 6.2 接口设计

统一前缀 `/api/admin/ai/agent/knowledge`，全部加 `@AdminOperation(permission = AI_CONFIG_EDIT, module = "knowledge", ...)`，super-only，写审计日志。

| 方法 | 路径 | 用途 | 主要入参 | 主要出参 |
| --- | --- | --- | --- | --- |
| GET | `/strategies` | 策略注册表 | 无 | 策略元数据、参数 schema、适用文档类型 |
| POST | `/drafts` | 上传草稿 | `file` | `draftId`、文件名、页数、大小、文档画像 |
| POST | `/drafts/{draftId}/preview` | 预览一种策略 | `strategyId`、`params` | 统计、告警、块列表、抽样 |
| POST | `/drafts/{draftId}/recommend` | LLM 推荐 | `maxCandidates`、`includePreview` | 画像、1～2 个推荐、理由、风险、置信度 |
| POST | `/drafts/{draftId}/publish` | 发布 | `strategyId`、`params`、`fileName?` | `documentId`、`state` |
| POST | `/drafts/{draftId}/evaluate` | 小评测 | `strategyIds`、`questionCount` | `runId`（异步） |
| GET | `/eval-runs/{runId}` | 查询评测 | 无 | 状态、进度、分策略指标 |
| POST | `/{id}/reindex` | 重建 | 可选 `strategyId/params` | 状态；缺省复现原策略 |

兼容：现有 `POST /knowledge` 保留，内部改为“草稿 + 默认 fixed 发布”，老前端不受影响；新前端走草稿接口。

#### 预览请求示例

```json
POST /api/admin/ai/agent/knowledge/drafts/1024/preview
{
  "strategyId": "heading",
  "params": {
    "targetChars": 360,
    "overlapChars": 60,
    "maxTokens": 480,
    "crossPage": true,
    "stripRepeatedHeaders": true
  }
}
```

#### 预览响应示例

```json
{
  "draftId": 1024,
  "strategyId": "heading",
  "stats": {
    "totalChunks": 128,
    "avgChars": 356,
    "minChars": 42,
    "maxChars": 468,
    "p95Tokens": 452,
    "pageCoverage": 1.0,
    "tinyRate": 0.047,
    "duplicateRate": 0.0,
    "estimatedIndexSeconds": 38
  },
  "warnings": [
    {"code": "TINY_CHUNK", "count": 6, "message": "6 个块少于 80 字，可能成为检索噪声"},
    {"code": "TABLE_SPLIT", "count": 1, "message": "第 12 页表格被切成 2 块，建议改用 table-aware"}
  ],
  "chunks": [
    {
      "index": 12,
      "pageStart": 3,
      "pageEnd": 4,
      "headingPath": "第二章 报到 > 2.1 现场签到",
      "sectionKey": "sec-2-1",
      "type": "paragraph",
      "chars": 342,
      "tokens": 401,
      "text": "……"
    }
  ],
  "samples": [
    {"index": 0, "head": "第一章 总则……", "tail": "……适用于全体本科生。"},
    {"index": 64, "head": "2.1 现场签到……", "tail": "……逾期视为放弃。"}
  ]
}
```

### 6.3 预览指标怎么读

| 指标 | 计算 | 异常信号 |
| --- | --- | --- |
| `totalChunks` | 块数 | 突然比同规模文档多 3 倍，说明切得太碎 |
| `avgChars` | 平均字符 | 远低于目标值，检查断句/标题识别 |
| `p95Tokens` | 95 分位 token | > 480 说明 token 兜底没生效 |
| `pageCoverage` | 有块的页 / 总页 | < 1 说明漏页或空白页处理有问题 |
| `tinyRate` | < 80 字的块 / 总块 | > 10% 会产生大量噪声 |
| `duplicateRate` | SimHash 近似重复块 / 总块 | > 5% 说明页眉页脚没剥干净 |
| `boundarySamples` | 每块首尾 40 字 | 人工看 5 条，检查是否从半句开始 |
| `warnings` | 规则告警 | 逐条处理，不要忽略 |

### 6.4 UI 交互

现有“公共知识库”页签改成三步式上传向导（保留表格列表）：

```text
┌─ 上传资料 ──────────────────────────────────────────────┐
│  [选择 PDF]  学生手册.pdf   12.4MB / 86 页 / 5.2 万字    │
│  文档画像：有目录 · 3 级标题 · 表格 8% · 问答 0%         │
└─────────────────────────────────────────────────────────┘
┌─ 选择分片策略 ──────────────────────────────────────────┐
│  (推荐) 按标题   ○ 固定长度   ○ 按句   ○ 父子块          │
│  目标 360 字（约 420 token）  重叠 60 字   [高级参数]    │
│  [AI 帮我选]  [开始预览]                                 │
└─────────────────────────────────────────────────────────┘
┌─ 预览 ──────────────────────────────────────────────────┐
│  128 块 · 平均 356 字 · 超限 0 · 覆盖率 100% · 预计 38s  │
│  ⚠ 6 个块少于 80 字    ⚠ 第 12 页表格被切开              │
│  [块列表] [原文对照] [并排对比]                          │
│  #12  P3-4  §第二章 报到 > 2.1 现场签到  342 字          │
│  "……"                                                  │
└─────────────────────────────────────────────────────────┘
[发布并索引]  [保存为默认策略]
```

交互要点：

- 策略卡片上直接写“适合什么、不适合什么”，不要只写技术名。
- 参数改动后 300ms 防抖自动重算预览；解析结果缓存，重算只跑分片。
- “并排对比”最多 3 种策略：块数、平均长度、超限数、覆盖率、告警数、抽样并排。
- “AI 帮我选”返回推荐卡：策略、参数、置信度、三条理由、两条风险；点击“用这个策略预览”直接填充。
- 发布前必须至少预览过一次；未预览的“直接发布”保留但二次确认（默认固定策略）。
- 重建索引弹窗显示当前策略，默认“沿用原策略”，可切换并重新预览。

### 6.5 预览 = 索引的保证

代码层面强制：

```java
// 预览与索引调用同一个方法，只有 persist 参数不同
List<DraftChunk> chunks = strategy.split(parsedDoc, params);
if (persist) {
    chunks = tokenGuard.enforce(chunks, params.maxTokens());
    knowledge.insertChunks(documentId, version, chunks);
}
```

测试层面强制：

- 同一 PDF、同一策略、同一参数，预览返回的 `chunks` 与索引落库的 `kb_chunk` 逐条比对：数量、pageStart/pageEnd、headingPath、text 完全一致。
- 该用例放进后端单测，作为发布门禁。

### 6.6 性能与安全

- 解析一次缓存：`pdfId + SHA-256` 为 key，Caffeine 本地缓存 30 分钟；100 页 PDF 解析约 1～3 秒，后续预览 < 100ms。
- 预览不调 embedding；`p95Tokens` 由 embedding 服务新增 `/tokenize` 接口批量返回，或 Java 用轻量 tokenizer 估算。
- 上传限制沿用 20MB / 200 页；草稿 24 小时未发布，定时清理 `pdf_document`（未被 `kb_document` 引用）。
- 草稿只能由上传它的管理员访问；发布、重建、撤回都写审计日志。
- 预览返回的 `text` 做 HTML 转义，前端不用 `v-html` 渲染。

---

## 7. 大模型推荐分片策略

### 7.1 为什么不是“把全文丢给模型”

- 100 页 PDF 约 5 万字，一次调用成本高、延迟大，且超出多数模型舒适上下文。
- 模型没有 tokenizer 级精度，直接让它“切”会得到不可复现的边界。
- 正确做法：**规则提取画像 + 抽样 8～12 段 + 严格 JSON 输出 + 注册表校验 + 规则兜底**。模型只做“选策略、给理由”，不做“切文本”。

### 7.2 输入：文档画像

```json
{
  "pages": 86,
  "chars": 52310,
  "language": "zh",
  "hasOutline": true,
  "headingLevels": 3,
  "headingCount": 42,
  "numberedClauseRatio": 0.31,
  "tablePageRatio": 0.08,
  "qaPatternCount": 0,
  "avgParagraphChars": 180,
  "repeatedHeaderRatio": 0.72,
  "samples": [
    {"page": 1, "heading": "第一章 总则", "text": "……"},
    {"page": 12, "heading": "2.1 现场签到", "text": "……"},
    {"page": 40, "heading": "第四章 宿舍管理", "text": "……"}
  ]
}
```

抽样规则：封面/目录各 1 段、每个一级标题下 1 段、随机 3 段、表格页 1 段；总长度控制在 3000～5000 字。

### 7.3 规则先行

先跑规则，得到一个候选集，再让 LLM 在候选集里选，降低胡选概率：

| 特征 | 规则结论 |
| --- | --- |
| `hasOutline && headingLevels >= 2` | 候选加 `heading`、`parent-child` |
| `numberedClauseRatio > 0.15` | 候选加 `heading` |
| `qaPatternCount >= 5` | 候选加 `qa-pair`，并提示可生成 FAQ |
| `tablePageRatio > 0.15` | 候选加 `table-aware` |
| `avgParagraphChars > 300 && !hasOutline` | 候选加 `sentence`、`semantic` |
| `pages <= 10 && chars < 8000` | 候选只留 `fixed`、`sentence` |
| `pages > 50 && hasOutline` | 候选加 `parent-child` |

候选为空时默认 `fixed`，不调用 LLM。

### 7.4 Prompt 模板

```text
你是校园知识库的文档切分顾问。根据文档画像和抽样文本，从候选策略中选出最适合的 1～2 种。
候选策略：{{candidates}}（含每种策略的适用说明与参数 schema）
文档画像：{{profile}}
抽样文本：{{samples}}

要求：
1. 只能选择候选列表中的 strategyId，不得发明新策略。
2. 参数必须符合 schema，targetChars 在 200～600，maxTokens ≤ 480。
3. 理由必须引用抽样中的具体结构（标题、条款、表格、问答），不要写空话。
4. 指出至少 1 条风险（例如表格被切、标题识别失败、块数过多）。
5. 只输出 JSON，不要 Markdown 代码块。

输出格式：
{
  "recommendations": [
    {
      "strategyId": "heading",
      "params": {"targetChars": 360, "overlapChars": 60, "maxTokens": 480},
      "confidence": 0.0,
      "reasons": ["...", "...", "..."],
      "risks": ["...", "..."]
    }
  ],
  "docProfile": {
    "type": "手册/条款/问答/表格/通知",
    "structure": "有目录、3 级标题、条款编号密集",
    "hasTables": true,
    "hasQA": false
  }
}
```

### 7.5 校验与回退

按顺序执行，任何一步失败都回退到规则首选：

1. JSON 可解析，`recommendations` 是 1～2 个对象。
2. `strategyId` 在注册表中，且在候选集内。
3. `params` 通过策略自己的 `validate()`：范围、必填、互斥。
4. `confidence` 在 0～1；低于 0.55 视为低置信，UI 显示“建议人工确认”，不默认选中。
5. 调一次 `preview` 验证该参数能产出块；产出 0 块或告警率 > 30%，降级到规则首选。
6. LLM 超时（建议 15s）或返回非法，直接用规则首选，并在 UI 标注“规则推荐”。

### 7.6 成本与缓存

- 每份文档 1 次调用，输入 3～5k token，输出 < 1k token；按现有模型成本可接受。
- 缓存 key：`pdfId + 内容 SHA-256 + 候选集版本`；同一文档重复打开不重复调用。
- 推荐结果落 `kb_document.strategy_params` 旁边的 `recommendation` JSON 字段（可选），便于复盘“当时为什么选它”。

---

## 8. 评测闭环：怎么证明“最佳”

### 8.1 评测集

每份重点文档 20～30 题，人工校对，类型覆盖：

| 类型 | 数量 | 例子 | 考察 |
| --- | ---: | --- | --- |
| 单跳事实 | 8 | “现场签到截止到几点？” | 正确块能否召回 |
| 多跳/跨段 | 5 | “休学后复学需要哪些材料，去哪里办？” | 父子/邻居扩展 |
| 精确术语 | 4 | “SQ-2026 表格在哪个附件？” | 关键词召回 |
| 数字/表格 | 3 | “四人间住宿费一年多少？” | 表格策略 |
| 不可回答 | 5 | “校长办公室电话是多少？”（资料没有） | 拒答准确率 |

出题方式：

- 优先人工从文档里挑 10 题，保证 gold 质量；
- 再用 LLM 从章节生成 10～20 题，人工删掉歧义题、补 gold 页码/章节；
- gold 用 `sectionKey + page` 表示，不要求逐字 span，降低标注成本。

现有 `rag-eval.cjs` 的 8 项继续保留，作为端到端冒烟；新评测作为离线质量评估，不替代它。

### 8.2 影子索引

复用现有版本机制，不新建集合：

1. 发布前，为每个候选策略生成一个临时 `version`（UUID），把块写入 `kb_chunk` 和 Qdrant，payload 带 `version`。
2. 检索时显式过滤 `version = 评测版本`，避免污染正式检索。
3. 评测结束删除该版本的 Qdrant points 和 `kb_chunk` 行；失败也走清理。
4. **前置改动**：`KnowledgeVectorClient.search()` 增加 `version` 过滤（正式检索传 `active_version`），否则评测期间正式问答会看到影子块。这同时修复“重建期间旧版本 id 被 MySQL 丢掉、召回变少”的隐性问题。

### 8.3 指标

| 指标 | 定义 | 数据来源 |
| --- | --- | --- |
| Hit@5 | 前 5 条证据中至少一条命中 gold section/page | 检索结果 + gold |
| MRR@10 | 第一条正确结果的排名倒数 | 检索结果 |
| Context Precision | 前 5 条中相关条数 / 5 | 检索结果 + gold |
| Faithfulness | 答案断言中被证据支持的比例 | LLM judge + 证据 |
| Citation Support | 被引用证据确实支撑对应结论的比例 | LLM judge |
| Refusal Accuracy | 不可回答被拒 + 可回答未误拒的比例 | 规则 + 人工抽查 |
| Avg Latency | 检索 + 生成耗时 | 调用日志 |
| Index Cost | 块数、token 数、索引耗时 | 索引任务 |

### 8.4 faithfulness 与引用支撑怎么判

不要用“答案里有没有关键词”这种弱规则。用 LLM judge，严格 JSON：

```text
你是严格的答案审核员。给定问题、证据和答案，逐条判断答案中的事实性断言是否被证据支持。
只输出 JSON：
{"claims":[{"text":"...","supported":true,"evidence":1}],"unsupported":0,"total":3}
```

- `Faithfulness = supported claims / total claims`。
- `Citation Support`：对答案引用的每条来源，判断“该来源是否支持答案中对应结论”，输出 `supported: true/false`。
- judge 用与生成不同的提示词，温度 0；同一批测试固定模型版本；抽样 10% 人工复核，防止 judge 本身漂移。

### 8.5 评测流程

```text
选文档 → 选 2～3 个候选策略 → 生成/加载题目
  → 为每个策略建影子版本（异步，进度可查）
  → 逐题检索 + 生成（固定模型、固定提示词、温度 0）
  → 计算指标 → 汇总表 → 删除影子版本
  → 管理员看表选策略 → 正式发布
```

时间估算：20 题 × 3 策略 ×（检索 0.2s + 生成 2s + judge 1s）≈ 3～4 分钟；放异步任务，不阻塞上传。

### 8.6 打分与“最佳”

“最佳”不是单一指标最大，而是带约束的多目标：

```text
score = 0.45 × Hit@5
      + 0.25 × Faithfulness
      + 0.15 × CitationSupport
      + 0.10 × RefusalAccuracy
      + 0.05 × (1 - normalizedIndexCost)
```

约束：

- Faithfulness < 0.85 的策略直接淘汰，不管 Hit@5 多高。
- 索引成本超过文档平均 3 倍的策略，需要管理员显式确认。
- 样本 < 20 题时，不显示“最佳”，只显示“参考”，避免小样本过拟合。

### 8.7 轻量版（时间紧时）

- 不建评测表，不跑生成，只测检索：Hit@5、MRR@10、Context Precision。
- 题目 10 题，人工 gold 页码。
- 结果写进预览响应 `evaluation` 字段，不持久化。
- 这样 1 天内能做出“可对比”的效果，答辩时也有数据。

---

## 9. 检索与回答增强：分片之外的另一半

### 9.1 关键词召回 + RRF 融合

- MySQL 8.0 已支持 `FULLTEXT ... WITH PARSER ngram`，在 `kb_chunk.body` 上建全文索引。
- 查询时抽关键词（去掉“请问/怎么/哪些”等停用词，保留实体、编号、数字），走 `MATCH ... AGAINST` 取 top 20。
- dense top 20 与 keyword top 20 用 RRF 融合：

```text
RRF(d) = Σ 1 / (60 + rank_i(d))
```

- 融合后取 top 20 进入 rerank；不要直接把两路分数相加，量纲不同。
- 过滤条件与现有权限一致：PUBLIC / PRIVATE+owner / ADMIN，且 `version = active_version`。

### 9.2 Cross-encoder 重排

- 首选 `bge-reranker-base`（或 `bge-reranker-v2-m3`）ONNX，放 embedding 服务或 ai-service，新增 `/rerank`。
- 输入 query + 20 个候选块，输出相关性分数；取前 5，分数低于阈值（建议 0.3～0.4，需校准）的直接丢弃。
- 延迟：CPU 20 对约 50～150ms，可接受；GPU 更快。
- 如果部署环境不允许新增模型，P2 可先用“dense 分数 + keyword 分数 + 规则”融合，效果打折但比现在好。

### 9.3 父子块与邻居扩展

- 父子：命中子块 → 取父块正文 → 去重 → 喂模型；父块太长时只取命中子块前后各 1 段。
- 邻居：非父子策略下，命中块后取同文档、同版本、`chunk_index ± 1` 的块，拼成上下文；总长度控制在 2000 字以内。
- 去重：按 `parentId`、`sectionKey`、文本 SimHash 三重去重，避免同一段重复喂。

### 9.4 MMR 去重（可选）

- 5 条证据如果都是同一段的不同切片，会浪费上下文、降低覆盖。
- 用 MMR：`λ × relevance - (1-λ) × max_similarity`，λ=0.7；相似度用现成 embedding 或 Qdrant 返回向量。
- 轻量替代：按 `sectionKey` 限制同一章节最多 2 条。

### 9.5 阈值校准与拒答前置

- 0.40 是拍脑袋值，不同模型/策略分布不同；用评测集画 precision-recall，选“误召可接受、漏召最少”的点。
- 检索后先判断：top1 分数 < 阈值 或 rerank top1 < 阈值 → 直接拒答，不调用生成模型，省成本、少幻觉。
- 拒答文案沿用现有 `资料中未查到足以回答这个问题的依据。`，不要每次让模型自由发挥。

### 9.6 回答契约：从“答案级引用”到“断言级引用”

现状：`{"answer":"...","sources":[1]}`，只保证“用了第 1 条”，不保证“第 1 条支持这句话”。

建议改成：

```json
{
  "answer": "现场签到需在报到当日 17:00 前完成[1]。",
  "claims": [
    {"text": "现场签到需在报到当日 17:00 前完成", "sources": [1]}
  ],
  "sources": [1]
}
```

提示词同时给证据加元数据：

```text
[1] 文件：学生手册.pdf ｜ 页码：3-4 ｜ 章节：第二章 报到 > 2.1 现场签到
    正文：……
```

生成后校验：

1. `claims` 每条至少一个合法 source 下标。
2. 每条 claim 的 source 文本包含该 claim 的关键实体/数字（规则粗筛）。
3. 用 LLM judge 做一次“claim → source”支撑判断；不支持的 claim 删除或整段拒答。
4. 全部 claim 不支持 → 返回拒答，不返回半真半假的答案。

### 9.7 查询处理

- 查询截断改成 token 感知：按 tokenizer 截到 480 token，而不是固定 400 字符。
- 多轮追问：保留上一轮问题，但只取最近 1 轮、截到 220 字；避免上下文越滚越长。
- 关键词抽取：用于全文检索，不要用 LLM，规则 + 词典足够（部门名、编号、术语）。
- 拼写/别名：建立小型同义词表（“宿舍/公寓”“饭卡/校园卡”），查询时扩展。

### 9.8 幻觉成因 → 机制映射

| 现象 | 直接原因 | 本方案对应机制 |
| --- | --- | --- |
| 答不出、答错 | 正确块没召回 | hybrid + rerank + 阈值校准 + 评测 |
| 答一半、缺前提 | 块被页/窗口截断 | sentence/heading + 跨页 + 父子块 |
| 数字、条款错 | 表格/条款被拍平 | table-aware + heading + 表格整表 |
| 引用页码错 | 块跨页但只记起始页 | `pageStart/pageEnd` + 引用区间 |
| 答非所问 | 一块多主题 | 小目标块 + heading + MMR |
| 编造 | 证据不足仍作答 | 前置拒答 + 提示词 + claim 校验 |
| 引用不支持 | 只给编号不校验 | 断言级引用 + Citation Support |
| 索引失败 | token 超限/500 段 | token 兜底 + 放宽 maxParts |
| 长问题漂移 | query 截断 | token 感知截断 + 关键词 |
| 重建期召回变少 | 检索不按 version 过滤 | 增加 active_version 过滤 |

---

## 10. 数据模型与接口改动

### 10.1 DDL（MySQL 8.0）

```sql
-- 文档级策略与统计
ALTER TABLE kb_document
  ADD COLUMN strategy_id VARCHAR(32) NOT NULL DEFAULT 'fixed' AFTER scope,
  ADD COLUMN strategy_params JSON NULL AFTER strategy_id,
  ADD COLUMN chunk_count INT NOT NULL DEFAULT 0 AFTER strategy_params,
  ADD COLUMN avg_chunk_chars INT NOT NULL DEFAULT 0 AFTER chunk_count;

-- 块级元数据
ALTER TABLE kb_chunk
  ADD COLUMN chunk_index INT NOT NULL DEFAULT 0 AFTER version,
  ADD COLUMN char_count INT NOT NULL DEFAULT 0 AFTER body,
  ADD COLUMN token_count INT NULL AFTER char_count,
  ADD COLUMN page_end INT NULL AFTER page_number,
  ADD COLUMN heading_path VARCHAR(512) NULL AFTER page_end,
  ADD COLUMN chunk_type VARCHAR(16) NOT NULL DEFAULT 'paragraph' AFTER heading_path,
  ADD COLUMN parent_id CHAR(36) NULL AFTER chunk_type,
  ADD COLUMN section_key VARCHAR(64) NULL AFTER parent_id,
  ADD KEY idx_kb_chunk_order (document_id, version, chunk_index),
  ADD FULLTEXT KEY ft_kb_chunk_body (body) WITH PARSER ngram;

-- 评测（MVP 可只建这一张，题目与结果用 JSON）
CREATE TABLE kb_eval_run (
  id CHAR(36) PRIMARY KEY,
  document_id BIGINT NOT NULL,
  version CHAR(36) NOT NULL,
  strategies JSON NOT NULL,
  questions JSON NOT NULL,
  results JSON NULL,
  status VARCHAR(16) NOT NULL,
  error_message VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_kb_eval_doc (document_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

说明：

- `strategy_params` 用 JSON，便于策略演进；Java 侧用 Jackson 反序列化到各策略的 Params record。
- `section_key` 用于评测 gold 对齐；没有标题的文档可以用 `page-{n}-{index}` 生成。
- FULLTEXT 索引在大表上创建会锁表/耗时，放维护窗口；先用 `ALTER ... ALGORITHM=INPLACE, LOCK=NONE` 评估。
- 若不想动 `kb_chunk` 大表，可先建 `kb_chunk_meta` 侧表；但不推荐，JOIN 成本更高。

### 10.2 代码改动清单

| 文件 | 改动 | 备注 |
| --- | --- | --- |
| `rag/PdfChunker.java` | 拆为 `DocumentParser` + `ChunkStrategy`；保留 `fixed` 实现 | 现有单测改为 golden 测试 |
| `rag/strategy/*`（新增） | `ChunkStrategy`、`StrategyRegistry`、`Fixed/Sentence/Heading/ParentChild/QAPair/Table/Semantic` | Spring 组件自动注册 |
| `rag/PreviewService.java`（新增） | 解析缓存、预览、统计、告警、token 兜底 | 不写库、不调 embedding |
| `rag/KnowledgeServiceImpl.java` | 注入 registry；索引与重建使用策略；`retrieve` 支持父子/邻居/分数 | 保持 5 条上限可配 |
| `rag/KnowledgeVectorClient.java` | `search` 返回 `ScoredPoint(id, score)`；增加 version 过滤；支持 topK 参数 | 兼容旧调用 |
| `rag/PythonRagClient.java` | 改为接收 `chunks[]`（Java 已切好），Python 只 embed/upsert；或保留旧接口做降级 | 见 10.4 |
| `rag/KnowledgeAnswerServiceImpl.java` | 证据带文件/页码/标题；claim 级引用；后置支撑校验 | 提示词版本化 |
| `rag/AdminKnowledgeController.java` | 新增 drafts/preview/recommend/publish/evaluate 接口；审计注解 | 旧 POST 保留 |
| `mapper/KnowledgeMapper.java` | 批量 `findEvidence`、全文检索、元数据字段、评测 CRUD | 避免 N+1 |
| `ai-service/app/pdf_chunker.py` | 不再作为主分片；保留 `fixed` 兼容或删除 | 见 10.4 |
| `ai-service/app/main.py` | `/internal/rag/index` 接收 chunks；新增 `/tokenize`；可选 `/rerank` | 契约测试 |
| `web/frontend/admin/src/views/ai/AgentWorkspace.vue` | 三步向导、预览抽屉、对比表、推荐卡 | 复用现有页签 |
| `web/frontend/admin/src/api/assistant.js` | 新增策略/草稿/预览/推荐/评测 API | — |
| `db/2026-12-xx-rag-chunk-strategy.sql` | 上述 DDL | 单独迁移，可回滚 |

### 10.3 Java 与 Python 的取舍

**推荐：Java 统一分片，Python 只做向量与检索。**

理由：

- 预览在 Java 侧，正式索引如果走 Python，两套分片必然漂移；新增 7 种策略要维护两遍，不现实。
- Python 的价值是 PyMuPDF 解析、embedding、Qdrant 检索，不是重复实现分片。
- 改造成本低：`IndexRequest` 增加可选 `chunks[]`；有 `chunks` 时跳过 `pdf_chunker`，直接 embed/upsert；没有时保持旧逻辑，兼容旧客户端。

**备选：保留双实现 + 契约测试。** 只在“必须由 Python 解析 PDF 才能拿到表格结构”时采用；需要：
- 两侧共用一份 `golden-chunks.json`（同一 PDF、同一策略、同一参数的期望块）；
- CI 跑 Java/Python 各一遍，逐块比对；
- 策略 id/版本写进两侧配置，升级必须同步。

无论哪种，`provider=python` 时只允许 `fixed` 作为降级策略，其他策略在 Python 侧未实现前直接提示“该策略仅本地模式可用”。

### 10.4 兼容与迁移

- 旧 `kb_document` 行：`strategy_id` 默认 `fixed`；`strategy_params` 为空；重建时按 `fixed` 400/80 复现。
- 旧 `kb_chunk` 行：`chunk_index=0`、`page_end=page_number`、`chunk_type='paragraph'`；不参与父子/邻居扩展，直到重建。
- 旧 Qdrant points：payload 已有 `doc_id/owner_id/scope/version`，新增过滤不依赖新字段；`version` 过滤可直接用。
- 重建接口默认“沿用原策略”；管理员显式传 `strategyId` 才切换，并在响应里返回实际使用的策略。
- 发布新版本成功后，旧版本按现有 `cleanVersion` 清理；评测影子版本单独清理，不影响 active。
- 开关：`campus.agent.rag.chunk-strategy.enabled=false` 默认关闭；关闭时策略接口返回 404/空，旧上传路径不变。

### 10.5 与《AI 检索服务双后端拆分方案》的关系

那份方案的“不修改数据库表结构”红线，是为“Python 旁路迁移、默认关闭、随时回滚”设定的。本方案需要新增字段与全文索引，属于新的评审范围：

- 迁移脚本独立，先加列/索引，不改旧列语义；回滚只删新列（或保留不用）。
- Python 拆分方案仍然可以按原开关运行；本方案不强制 `provider=python`。
- 若两者同时落地，先做本方案的 Java 分片统一，再让 Python 只做向量，避免双分片叠加。

---

## 11. 实施计划

### P0：可预览、可选择、可发布（5～7 天）

| 事项 | 交付 | 验收 |
| --- | --- | --- |
| 拆 `DocumentParser` + `ChunkStrategy` + Registry | `fixed/sentence/heading` 三种策略 | 单测：同一 PDF 三种策略块数/元数据正确 |
| 块模型与 DDL | `DraftChunk`、`kb_document/kb_chunk` 新字段 | 迁移可在空库/现有库执行 |
| 预览服务与接口 | `drafts`、`preview`、`publish` | 预览 p95 ≤ 3s/100 页；预览与落库逐条一致 |
| 管理端三步向导 | 上传→选策略→预览→发布 | 手动走通 3 份演示 PDF |
| token 兜底 + maxParts 放宽 | 超限自动二次切；500→2000 | 构造 600 字中文块不报 512 错 |
| 顺手修 embedding 批量检查 | 逐条检查，不只看第一条 | 单测：批内第二条超长必须报错 |

P0 不改检索，默认仍 `fixed`，所以线上行为不变；新上传可选择 `sentence/heading`，不满意可重建回 `fixed`。

### P1：更像“聪明”的分片（5～7 天）

| 事项 | 交付 | 验收 |
| --- | --- | --- |
| `parent-child` | 父/子块、检索取父块 | 跨段问题 Hit@5 提升 |
| `qa-pair` | 问答对识别、FAQ 候选 | 问答文档答案不再被切断 |
| `table-aware` | PyMuPDF 表格抽取、整表/按行 | 表格数字题正确率提升 |
| LLM 推荐 | 画像、候选、Prompt、校验、回退 | 3 份文档推荐合理；非法输出能回退 |
| 对比 UI | 最多 3 策略并排 | 管理员 1 分钟内能选出策略 |
| 重建带策略 | 默认沿用、可切换 | 重建后 `strategy_id` 正确 |

### P2：用数据说话（5～8 天）

| 事项 | 交付 | 验收 |
| --- | --- | --- |
| 评测表与异步任务 | 影子版本、20 题、指标 | 3 策略对比报告 |
| keyword + RRF | `kb_chunk` 全文索引、融合 | 精确术语题 Hit@5 提升 |
| rerank | `/rerank`、top20→5 | 噪声块减少；延迟 +≤150ms |
| claim 级引用 | 证据元数据、claim 校验 | Citation Support ≥ 0.90 |
| 阈值校准 | 按评测集选阈值 | 拒答准确率 ≥ 0.85 |
| 验收报告 | baseline vs 新策略 | 可放进毕业论文/答辩 |

### 时间紧的 MVP

只做 P0 + “LLM 推荐（不评测）”：管理员能上传、选策略、看预览、发布，AI 能给推荐理由；用 10 题人工对比做定性验证。这样 1 周左右能演示，后续再补评测与检索。

---

## 12. 测试与验收

### 12.1 单测

- `FixedStrategyTest`：现有 `PdfChunkerTest` 迁移，保证 400/80 行为不变。
- `SentenceStrategyTest`：不切断句子；长句二次切；中英文标点。
- `HeadingStrategyTest`：大纲/字号/编号三种识别；无标题返回空；跨页章节合并。
- `ParentChildTest`：父块覆盖所有子块；子块 parentId 正确；page 区间正确。
- `TokenGuardTest`：超 480 token 必切；切后不超；surrogate pair 不拆。
- `PreviewEqualsIndexTest`：预览 chunks == 落库 chunks。
- `EmbeddingBatchTest`：批内任一条超 512 必须报错。

### 12.2 集成测试

- 上传 → 草稿 → 预览 3 种策略 → 发布 → 轮询 READY → 提问 → 引用页码正确。
- 重建：沿用原策略 / 切换策略 / 失败重试 3 次。
- 撤回：草稿删除、正式文档撤回、Qdrant 清理。
- 权限：非 super 管理员调策略/发布接口返回 403；普通学生不能访问管理端接口。

### 12.3 质量评测

- 3 份文档（学生手册、办事指南、规章制度），每份 20 题。
- baseline：现有 `fixed 400/80` + 现有检索。
- 对比：`heading`、`sentence`、`parent-child`（按文档类型选 2～3 个）。
- 报告：Hit@5、MRR@10、Faithfulness、Citation Support、Refusal Accuracy、索引成本。
- 现有 `rag-eval.cjs` 8 项全部通过。

### 12.4 性能

- 100 页 PDF 首次解析 ≤ 3s，缓存后预览 ≤ 300ms。
- 索引 100 页、400 块，embedding + upsert ≤ 60s（现有 16 条并发）。
- 回答 p95 不比 baseline 多 300ms（不含 rerank 首次加载）。

---

## 13. 风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 标题识别错误，整章切错 | 检索质量下降 | 预览显示 headingPath；无标题不硬切；可回退 sentence |
| 表格识别失败 | 数字题错 | 识别失败降级 fixed 并告警；不静默发布 |
| 父子块行数暴涨 | 索引慢、存储涨 | 子块 250 字、父块 1000 字；maxParts 按子块计；只对长文档开放 |
| LLM 推荐瞎选 | 管理员被误导 | 注册表校验 + 候选集限制 + 低置信提示 + 规则兜底 |
| 预览与索引不一致 | 上线效果和预览不同 | 同一 `split()`；PreviewEqualsIndexTest 门禁 |
| 评测过拟合 | 换文档就失效 | 每类文档单独出题；留 30% 题不参与调参；小样本不显示“最佳” |
| 评测成本/时间 | 上传等待过久 | 异步任务；轻量版只测检索；缓存答案与 judge |
| 全文索引锁表 | 线上抖动 | 维护窗口建索引；先 `ALGORITHM=INPLACE` 评估；必要时侧表 |
| 旧文档未重建 | 新能力只覆盖新文档 | 管理端显示“策略：fixed（旧）”，提供批量重建入口（谨慎） |
| Python 双实现漂移 | 预览/线上不一致 | 统一 Java 分片；Python 只 embed；契约测试 |
| 管理员不理解策略 | 选错 | 策略卡写适用/不适用；默认推荐；预览告警直接说人话 |

---

## 14. 待确认问题

1. **文档类型**：本期只做 PDF，还是同时支持 DOCX/Markdown？如果只做 PDF，`DocumentParser` 先按 PDFBox 设计，后续加 `TikaParser` 即可；DOCX 的标题/表格结构比 PDF 好抽，建议至少留接口。
2. **迁移接受度**：能否接受 `kb_document/kb_chunk` 加字段 + `kb_chunk` 全文索引？MySQL 8.0 已满足；如果答辩环境不能停机，需安排维护窗口。
3. **reranker**：是否允许新增一个 300MB～1GB 的模型/服务？不允许的话，P2 用“dense + keyword + 规则”替代，效果打折但不阻塞。
4. **工期**：答辩前能投入几天？决定做 P0、P0+P1，还是全量 P2。
5. **学生个人 PDF**：是否也开放策略选择？建议先只开放管理员公共库，学生端沿用默认 fixed，避免把复杂度暴露给学生。
6. **是否保留 Python 分片**：如果近期不打算启用 `provider=python`，建议直接删掉 Python 分片，减少维护面；如果还要保留，按 10.3 的契约测试执行。

---

## 15. 附录

### A. 策略注册表元数据示例

```json
{
  "id": "heading",
  "name": "按标题/条款切分",
  "description": "识别目录、字号、条款编号，按章节聚合；适合手册、规章制度。",
  "suitableFor": ["手册", "规章制度", "实验指导"],
  "notSuitableFor": ["无标题扫描件", "纯表格"],
  "paramsSchema": {
    "targetChars": {"type": "int", "min": 200, "max": 600, "default": 360},
    "overlapChars": {"type": "int", "min": 0, "max": 120, "default": 60},
    "maxTokens": {"type": "int", "min": 256, "max": 480, "default": 480},
    "maxSectionChars": {"type": "int", "min": 600, "max": 2000, "default": 1200}
  },
  "costLevel": "low",
  "stability": "high"
}
```

### B. 管理端调用顺序

```text
GET  /strategies
POST /drafts                       （multipart）
POST /drafts/{id}/recommend        （可选）
POST /drafts/{id}/preview          （每种策略一次）
POST /drafts/{id}/evaluate         （可选，异步）
GET  /eval-runs/{runId}            （轮询）
POST /drafts/{id}/publish
GET  /                              （列表轮询 READY）
```

### C. 代码事实索引

- 分片：`web/backend/src/main/java/com/campus/platform/module/ai/rag/PdfChunker.java`
- 索引/检索：`.../rag/KnowledgeServiceImpl.java`
- 向量客户端：`.../rag/KnowledgeVectorClient.java`
- Python 客户端：`.../rag/PythonRagClient.java`
- 回答：`.../rag/KnowledgeAnswerServiceImpl.java`
- 管理端接口：`.../rag/AdminKnowledgeController.java`
- Mapper：`.../module/ai/mapper/KnowledgeMapper.java`
- Python 分片：`web/ai-service/app/pdf_chunker.py`
- 向量服务：`web/ai-service/app/vector_store.py`
- Embedding 服务：`docker/embedding/server.py`
- 部署参数：`docker-compose.agent.yml`
- 管理端 UI：`web/frontend/admin/src/views/ai/AgentWorkspace.vue`
- 现有 RAG 验收：`tests/browser/e2e/rag-eval.cjs`
- 建表脚本：`web/backend/src/main/resources/db/2026-11-09-agent-knowledge.sql`

---

**一句话总结**：把“分片”从一段硬编码升级为“可注册、可预览、可推荐、可评测”的策略体系；预览与索引同源，默认策略不变；再用 hybrid + rerank + 父子块 + 断言级引用补齐检索与回答侧，才能真正做到“答得准、引得住、少幻觉”。
