# 梧桐校园 Ai-campus · UI 设计审查报告（v2 · 真实数据全量）

- **审查方法**：apple-design skill（Apple HIG 123 页 + 跨平台翻译 + craft lens），五镜头按序审查：无障碍 → 平台惯例 → 视觉工艺 → 交互 → 内容文案
- **审查对象**：学生端 13 个页面（1440 桌面 / 390 移动，浅色 + 深色）、管理端 9 个页面（1440），全部在 Docker 真实环境、真实账号、真实数据下截图
- **证据**：Playwright + Edge 实机截图 25 张（`ui-design-runs/apple-design-review-20261207/real-data/`）、`getComputedStyle` 对比度实测、DOM 度量、源码核对、MySQL 数据核对
- **账号**：学生 `2021001 / 123456`（张三），管理 `admin / admin123`
- **修订说明**：v1 是后端未启动时的空态审查，其中"导航溢出""登录卡片重心偏上""右栏为空"三条经实测证伪，本版已删除；"首屏图片 6–8MB"已修正为"public 残留 16MB 无引用位图"。本版结论全部基于真实数据。

---

## Summary

**整体评级：Critical issues（1 个 Critical + 7 个 High）。**

这套界面的底子比大多数毕业设计扎实：语义化 tokens、明暗双主题、统一的文案声音、图片 alt 与焦点环齐全，3D 校园是全项目最有记忆点的一笔。它也能被一句话描述——"在梧桐下，把六类校园服务收进一个蓝白门户"。

**但它现在有一个系统级无障碍缺陷（辅助文字对比度全线低于 4.5:1），以及一组"真实数据一填就露出来"的问题**：深色下图片全亮、详情页主图两侧留白、移动端首屏被 Hero 占满、活动模块在学生端完全为空。这些问题在空态截图里看不见，一上真实数据就非常显眼。

更关键的是：**项目的好数据全都躺在"已结束"里，13 条未来活动卡在"待审核"**（详见「数据与内容准备」）。不处理这一条，答辩现场打开"校园活动"就是一片空白，而这恰恰是毕设的主线功能。

---

## Critical

### C1. 辅助文字对比度全线不达标（`--ink-3`）

**What**：两端所有用 `--ink-3` 的时间、浏览量、说明文字、占位符，对比度都低于 WCAG AA 的 4.5:1。实测（`getComputedStyle` 取色后按 WCAG 公式计算）：

| 场景 | 色值 | 对比度 | 结论 |
|---|---|---|---|
| 学生端 `--ink-3` on `--paper #F1F4F6` | `#6C7B8B` | **3.92:1** | 不达标 |
| 学生端 on `--surface #FBFDFD` | `#6C7B8B` | **4.25:1** | 不达标 |
| 学生端 on `--surface-2 #F2F5F7` | `#6C7B8B` | **3.96:1** | 不达标 |
| 管理端 on `--paper #F4F4FA` | `#767187` | **4.28:1** | 不达标 |
| 管理端 on `--surface #FFFFFF` | `#767187` | 4.69:1 | 勉强 |

受影响的是高频信息：列表项的时间与浏览量、卡片副标题、表单占位符、表格空值提示。字号又恰好是 11–13px（见 H3），**小字 + 低对比度叠加**，是答辩现场投屏后最先糊掉的一层。

**Why**：
> `accessibility.md › Vision`: "Strive to meet color contrast minimum standards." 附表规定 17pt 以下文字最低 4.5:1。
> `color.md › Best practices`: "Make sure all your app's colors work well in light, dark, and increased contrast contexts."

**Fix**：只改一个 token 值，两端各一处：

```css
/* student/src/styles/tokens.css */
--ink-3: #5B6878;   /* paper 5.14:1 / surface 5.57:1 / surface-2 5.19:1 */

/* admin/src/styles/tokens.css */
--ink-3: #5F5B70;   /* paper 5.96:1 / surface 6.53:1 */
```

深色主题的 `--ink-3: oklch(62% 0.02 250)` 实测约 4.94:1，已达标，不动。

---

## Improvements

### High

#### H1. 请求失败时把 axios 的英文技术文案直接弹给用户，且重复堆叠、遮挡导航

**What**：`student/src/utils/request.js` 的响应错误分支仍是 `biz?.message || error.message || '网络异常'`。后端 500 且无 body 时，`error.message` 就是 `Request failed with status code 500`——英文 + HTTP 状态码。实测一次首屏并发 5–7 个接口失败，会弹出同数量同名 toast；桌面端 toast 位于顶部居中，会盖住"互助问答""动态广场"两个导航项（`elementFromPoint` 命中 `el-message__content`）；移动端每条几乎占满 390px 宽。

**Why**：
> `writing.md › Best practices`: "Write clear error messages. … display it as close to the problem as possible, avoid blame, and be clear about what someone can do to fix it."
> `feedback.md › Best practices`: "Consider integrating status feedback into your interface." —— 状态反馈应贴着内容，不该用全局弹窗打断。

**Fix**：

```js
// student/src/utils/request.js —— 替换错误分支里的 message 计算
function friendlyMessage(error) {
  const biz = error.response?.data
  if (biz?.message) return biz.message          // 后端业务文案优先
  if (!error.response) return '网络连接中断，请检查网络后重试'
  const s = error.response.status
  if (s === 401) return null                    // 交给 handleAuthExpired，不弹
  if (s === 403) return '没有权限执行这个操作'
  if (s === 404) return '内容不存在或已被删除'
  if (s >= 500) return '服务暂时不可用，请稍后重试'
  return '操作没有完成，请稍后重试'
}
```

```js
// 同一个文件：去重 + 限时 + 下移，避开 64px 的 header
ElMessage({ message, type: 'error', grouping: true, duration: 3000, showClose: true, offset: 84 })
```

页面级加载失败继续用现有的 `.load-error` 行内条（带"重新加载"，这个设计是对的），全局 toast 只负责"操作失败"。

---

#### H2. 深色模式下所有图片保持原亮度，像一排灯箱

**What**：深色首页与深色闲置列表里，Hero 校园照、3 张白底闲置实拍（台灯/保温杯/跑鞋）、学习搭子 AI 图、AI 学习配图全部以原始亮度呈现。深色底 `oklch(17%)` 与纯白图片之间对比极端，12 张卡片同时发亮，视觉重心被图片抢走，卡片边界反而消失。这不是"深色模式没做完"，而是**缺少内容层的亮度适配**。

**Why**：
> `dark-mode.md › Best practices`: "Test your content to make sure that it remains comfortably legible in both appearance modes."

**Fix**：给内容图片加一层深色归一，而不是整体调暗（会脏）：

```css
[data-theme="dark"] .card-media img,
[data-theme="dark"] .hero-media img,
[data-theme="dark"] .detail-gallery img {
  filter: brightness(.88) contrast(1.04) saturate(.95);
}
/* 图片容器加一道内描边，重建边界 */
[data-theme="dark"] .card-media { box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
```

`filter` 只作用于位图，不影响图标与文字；截图对比确认后再微调 `.88` 这个值。

---

#### H3. 字号阶梯整体偏小，层级靠"挤到 8px"来拉开

**What**：实测 `.header-brand small`（WUTONG CAMPUS）**8px**，侧栏 `.nav-group` **10px**，`.text-btn`（重新加载、给我推荐、编辑）**11px / 高 24px**，`.hero-copy p` **12px**，`--fs-cap` 0.6875rem = **11px**。桌面端 HIG 的参考下限是 10pt、默认 13pt；8px 的英文小标与 10px 的分组标题在 1440 投屏上基本只能看出"有一行灰字"。

问题不在单个字号，而在**阶梯被压平了**：正文 13px、辅助 11–12px、标签 8–10px，三档之间只差 1–2px，层级靠字重和颜色硬撑。

**Why**：
> `typography.md › Ensuring legibility`: "Use font sizes that most people can read easily." 附 macOS 默认 13pt / 最小 10pt。
> `typography.md › Conveying hierarchy`: "Adjust font weight, size, and color as needed to emphasize important information and help people visualize hierarchy."

**Fix**：把阶梯拉开，而不是整体放大：

```css
/* student/src/styles/tokens.css */
--fs-cap: 0.75rem;    /* 11px → 12px：标签、chip、时间 */
--fs-xs:  0.8125rem;  /* 12px → 13px：辅助说明 */
--fs-sm:  0.875rem;   /* 13px → 14px：次要正文 */
--fs-body:0.9375rem;  /* 15px → 15px 保持 */
```

```css
/* MainLayout.vue */
.header-brand small { font-size: 10px; letter-spacing: .12em; }  /* 8 → 10，靠字距而不是字号做"小标" */
.nav-group { font-size: 11px; }                                   /* 10 → 11 */
.text-btn { font-size: 12px; min-height: 28px; }                  /* 11 → 12，点击高度补到 28 */
```

---

#### H4. 移动端首屏被 Hero 占满，真实内容要滚两屏才出现

**What**：390×844 下，首页 Hero 卡高 **554px**（占视口 66%）；动态广场的 Hero 卡高约 400px，加上搜索框、"热门话题与动态"折叠面板，**第一条真实动态出现在第三屏**。同时顶栏在 390px 内塞了 7 个可点控件：汉堡（25×38）、品牌字标（123×33）、搜索（35×38）、主题（35×42）、通知（32×38）、发布（34×34）、头像（32×32）——除品牌外全部低于 iOS 惯例的 44×44，汉堡的 25px 宽甚至低于 28 的最小值。

**Why**：
> `accessibility.md › Mobility`: "Offer sufficiently sized controls." 附表 iOS 44×44 为默认、28×28 为最小。
> `layout.md › Visual hierarchy`: "Order content by relative importance." —— 首屏应该先给内容，再给装饰。

**Fix**（两件事，都不动桌面）：

1. **移动端顶栏收敛**：只留 品牌 + 搜索 + 汉堡，主题/通知/发布/头像收进抽屉；汉堡点击区补到 44×44。

```css
@media (max-width: 760px) {
  .header-brand small { display: none; }        /* 只留"梧桐校园" */
  .top-actions .icon-btn { min-width: 44px; min-height: 44px; }
}
```

2. **移动端 Hero 降级**：改用"标题 + 一行说明 + 一个主按钮"的紧凑版，图移到下方或直接隐藏；首页 Hero 目标高度 ≤ 260px。

```css
@media (max-width: 760px) {
  .hero-card { min-height: 0; padding: 24px 20px; }
  .hero-media { display: none; }               /* 或 height: 180px; object-fit: cover */
}
```

---

#### H5. 详情页主图固定 340px 高 + `contain`，两侧大片留白，页尾大片空白

**What**：`views/idle/Detail.vue` 的轮播写死 `height="clamp(220px, 38vw, 340px)"`，图片 `fit="contain"`。1440 下容器 944px 宽、图高 340px，竖构图的台灯照片实际只占中间约 255–400px，两侧各留 150px 灰底（`--surface-2`）。1440 截图里主图区像一个"夹在灰框里的小图"。失物详情同理（340px 图在 594px 容器里）。两个页面在内容结束后还有 300–550px 空白才到 footer。

**Why**：
> `layout.md › Visual hierarchy`: "Align elements to make them easier to scan, and use indentation to convey hierarchy." —— 图片没有与标题、信息栏对齐，破坏了栅格。

**Fix**：把"固定高度 + contain"改成"比例容器 + cover"，点击预览看全图：

```css
/* idle/Detail.vue */
.gallery { border-radius: 12px; overflow: hidden; background: var(--surface-2); }
.gallery :deep(.el-carousel__container) { aspect-ratio: 4 / 3; height: auto !important; }
.gallery :deep(img) { object-fit: cover; }
```

```html
<!-- 模板里去掉固定 height，交给 CSS -->
<el-carousel :arrow="detailImages.length > 1 ? 'hover' : 'never'">
```

同时给详情页补一块"相关内容"（同分类闲置 3 条 / 同地点失物），把页尾空白变成动线。

---

#### H6. 活动模块在学生端完全不可见——不是空态设计问题，是数据流没打通

**What**：这是本次审查最重要的发现。数据库 `activity` 共 164 条：

| status | audit_status | 条数 | 时间范围 |
|---|---|---|---|
| 2 已结束 | 1 通过 | **142** | 2026-09-15 ~ 11-28 |
| 0 报名中 | **0 待审核** | **13** | 2026-12-07 ~ 12-10 |
| 2 已结束 | 0 待审核 | 6 | — |
| 3 已下架 | — | 3 | — |

学生端列表只查 `audit_status=1 且 status ∈ {报名中, 已满}`。**唯一 13 条未来活动全部卡在待审核**，所以学生端 total = 0；首页活动区只能显示一条 1400px 宽的灰条"该分类暂无活动"，没有任何行动引导。

而这 13 条待审活动的标题**全部是"期末复习笔记交流"**，描述完全相同，只有日期在 12-07~12-10 之间循环——管理端审核页看起来是 8 张一模一样的卡片连拍。反过来，142 条已结束活动的标题质量很好（"东区书友会 · 校园摄影漫步""草坪音乐开放麦""小型机器人创意组队"），却因为"已结束"永远不出现在学生端。

**Why**：
> `writing.md › Best practices`: "Provide clear next steps on any blank screens. … guide people on actions they can take, and give them a button or link to do so if possible."
> `layout.md › Visual hierarchy`: 首屏最大的一块给了"暂无"，等于把最重要的位置空着。

**Fix**：分两步，先通数据，再改空态。

1. **数据侧**（答辩前 10 分钟，见实施方案 SQL）：把 13 条待审里的 10 条改成不同标题/描述/分类，日期保持未来；保留 2–3 条待审用于演示"审核 → 学生端可见"的闭环。这样管理端审核页不再是 8 连拍，学生端活动列表立刻有 10 条。
2. **产品侧**：活动列表加"进行中 / 往期回顾"两个 tab，让 142 条历史活动可见；空态从灰条改成带图 + "去发布一个活动"按钮的 EmptyBox（组件已有，直接复用）。

---

#### H7. 管理端审核页的落地页与徽章语义对不上，内容管理是一张只读死页

**What**：侧栏"活动审核 **19**"是一个待办入口，点进去默认却停在"全部内容"（共 164 条），要再点一次"待人工审核"才看到那 19 条。同一屏上还有两套筛选控件：顶部"全部内容 / 待人工审核"是胶囊，下面"活动 / 闲置 / 失物 / 动态 / 搭子"是下划线 segment——同一层级的筛选用了两种视觉语言。

"内容管理"页更弱：类型下拉、表格 7 列，**操作列 10 行全部是"—"**，"作者 ID"显示 76、75、74 这样的数字，"审核"列全部"待审核"。一个叫"管理已发布内容的下架与恢复"的页面，没有任何可执行动作。

**Why**：
> `writing.md › Best practices`: "Build language patterns. Consistency builds familiarity, helping your app feel cohesive, intuitive, and thoughtfully designed."
> `lists-and-tables.md › Content`: "Keep item text succinct so row content is comfortable to read." / "Use descriptive column headings."

**Fix**：

1. 审核页默认落在"待人工审核"，"全部内容"作为次要 tab；两套筛选统一成一套（保留 segment，顶部胶囊改成同一组内的"待审 / 全部"开关）。
2. 内容管理补操作：`下架` / `恢复` 两个动作 + 二次确认；"作者 ID"换成 `昵称（学号）`，需要后端 join 一次 user 表；"审核"列改为"审核状态 + 上架状态"两列。

---

### Medium

#### M1. 举报处理页把后端枚举 `other` 直接渲染成英文

`views/report/ReportList.vue:39` 是裸的 `<el-table-column prop="reasonType" label="举报类型" width="100" />`。截图里 10 行有 5 行显示 `other`，中文界面中间夹一个英文枚举，非常刺眼。

```js
// 加一个映射，和"对象类型"列的处理方式保持一致
const REASON_LABEL = { spam: '广告引流', abuse: '辱骂攻击', fraud: '诈骗', porn: '色情低俗', other: '其他' }
const reasonText = (v) => REASON_LABEL[v] || v || '—'
```

> `writing.md › Best practices`: "No jargon." 枚举值是给系统看的，不是给人看的。

同一页还有三处可顺手修：举报原因被截断成"请核对随手拍是否涉及他…"（加 `show-overflow-tooltip`）、"被举报对象"只有 `#368`（补标题摘要）、"处置结果"全空（空值给 "—"，与公告页保持一致）。

#### M2. 问答详情把 ISO 时间的 `T` 直接显示出来

`views/qa/Detail.vue:17` 与 `:35` 都是 `String(createTime).slice(0, 16)`。后端返回 `2026-11-03T00:23:00`，切完就是 `2026-11-03T00:23`——**T 分隔符裸露**。全站其他位置是 `2026-11-16 00:24:15` 或"1 个月前"，只有这里不一致。

```js
// utils/format.js
export const fmtDateTime = (s) => String(s || '').replace('T', ' ').slice(0, 16)
```

#### M3. 双端品牌色不统一，学生端的紫色语义自相矛盾

学生端 `--brand: #315FDB`（蓝），管理端 `--brand: #5B4BD1`（紫），两套都成立，但并排看像两个产品。更具体的问题是学生端内部：`学习搭子` 的学科标签用紫底（`#EEEAFB` 一类），而 tokens 里紫色原本承担"身份徽章"语义——**同一个颜色在同一端指了两件事**。

> `color.md › Best practices`: "Avoid using the same color to mean different things."

建议：管理端保留紫色（后台气质对），学生端把学科标签改成 `--brand-soft` 蓝底，紫色只留给"认证/身份"。品牌色统一代价大，收益小，不建议动。

#### M4. 两个 `index.html` 预加载了 Google Fonts，`src` 里一次都没用

`student/index.html:13` 与 `admin/index.html:13` 都请求 `Fraunces`（衬线展示）+ `Plus Jakarta Sans`（界面），而 `src` 全量 grep 结果为 0——`tokens.css` 的 `--font-sans` / `--font-display` 全是系统字体栈。等于**每个用户多付一次跨域字体请求，换来的字体一次也没渲染**。国内网络下 `fonts.googleapis.com` 还可能直接超时，拖慢首屏。

二选一，不要停在中间：
- **要性格**：`--font-display: "Fraunces", ...` 真正用在 H1 和 section 标题上（这是最省力的"记忆点"来源）；
- **要速度**：删掉两处 `<link>` 与 `preconnect`，全站用系统栈。

#### M5. `public/images` 里 16MB 位图只有 1.1MB WebP 被引用

页面实际引用的是 7 个 `.webp`（合计 1.1MB）+ 若干 `.jpg`。同目录还留着 `campus-v2.png 3.1MB`、`generated-social-campus.png 2.3MB`、`generated-activity-campus.png 2.1MB`、`generated-ai-study.png 1.7MB`、`hero-bg.png` 等母版，合计约 16MB。`public/` 下的文件会被 Vite 原样复制进 `dist`，**答辩部署包里白背 15MB**。

修：把这些 PNG 移到 `design-assets/`（仓库内但不进构建），或加进 `.gitignore`。

#### M6. 所有列表的分页器都没有 `hide-on-single-page`

全站 `el-pagination` 共 6 处，`hide-on-single-page` 出现 0 次。空数据或失败态下会出现"共 0 条 + 一个孤立的分页器"，比不显示更让人困惑。

```html
<el-pagination hide-on-single-page ... />
```

#### M7. 管理端表格的空值没有占位符

用户管理的"手机号"列、举报处理的"处置结果"列，空值就是纯空白；而系统公告页的"发布时间"空值是"—"。同一套后台，三种空值处理。

统一成一个 `EmptyCell` 组件或 CSS `:empty::after { content: '—' }`。

#### M8. 术语与格式在全站不统一

- 问答状态：列表页叫"待采纳"，详情页叫"待答"；
- 浏览量：列表"68 次浏览"，详情"68 浏览"；
- 时间：学生端 `2026-11-16 00:24:15`，管理端助手卡 `2026/11/19 01:45:54`，问答详情 `2026-11-03T00:23`；
- 按钮：管理端"新建公告 / 上传并发布 PDF / 保存配置"，学生端"发现校园活动 / 找 AI 帮忙"，动词开头一致，这条是好的，保持。

> `writing.md › Best practices`: "Adopt capitalization rules that align with your app's style, then apply them consistently."

建议建一个 `constants/copy.js`，把状态词、时间格式、计数单位集中定义。

#### M9. 问答列表标题全部用品牌蓝加粗，蓝色语义超载

126 条问答，每一条标题都是 `--brand` 蓝 + 700 字重。蓝色在同一屏里同时表示"可点击链接""主按钮""标题强调"，视觉上找不到落点。

> `color.md › Best practices`: "Avoid using the same color to mean different things. … if you use your brand color to indicate that a borderless button is interactive, using the same or similar color to stylize noninteractive text is confusing."

改：标题用 `--ink`，hover 时变蓝；蓝色只留给"我要提问"和真正可点的操作。

#### M10. 个人中心：无图动态是一块灰色占位，"学习进度 0/0/0"独立成块

"我的近期发布"三张卡里，动态那条没有封面，渲染成一块灰底 + 一个山形图标——**看起来像图片加载失败**。另外"学习进度"占了一整块横向空间，三个数字全是 0，信息量为零，却排在"我的近期发布"之后抢走一屏。

改：无图动态改成纯文字卡（浅色底 + 正文摘要 + 话题标签），明确"这是一条文字动态"；学习进度在 0 值时折叠进用户卡的统计区（那里已经有"0 累计错题"）。

### Low

- **L1**：管理端登录页明示 `admin / admin123`。演示环境可接受，但答辩时是安全扣分点——建议改成"演示账号见答辩说明"，或首次登录强制改密。
- **L2**：看板 4 个 KPI 只有总量，没有"较昨日/较上周"。加一行小字环比，运营感立刻不同。
- **L3**：各模块发布量柱状图无数据标签，Y 轴 0–180，五根柱子几乎等高，AI 会话那根是 0 看不见；失物环形图中心空着。柱状图加 `label: { show: true, position: 'top' }`，环形图中心放总数。
- **L4**：详情页没有"相关推荐 / 发布者的其他内容"，内容结束后直接到 footer。
- **L5**：3D 校园是全项目最有记忆点的东西，但首页只以一个覆盖在图片底部的横条"探索 3D 校园"呈现，像一个次要入口。建议在 Hero 主按钮组里给它一个位置。

---

## Craft notes

**设计论点**：一个蓝白色的校园服务门户，用实景照片和圆角卡片，把活动、闲置、失物、搭子、问答、AI 学习收进一个入口。文案有统一的声音——"课表之外，还有整个校园""好物不闲置""每一份遗失，都有回应"——这是很多毕设没有的东西。

**记忆点**：**3D 校园**。它是全站唯一"别人做不出来"的部分：玻璃穹顶、梧桐树、悬浮的服务标签、WASD 移动。可惜它被藏在首页图片底部的一条横条里。如果只允许改一处来提升"被记住的概率"，我会把 3D 校园提到 Hero 主按钮旁边，而不是继续加第四个图文 section。

**排版：承诺了性格，交付了默认。** 两个 `index.html` 都预加载了 Fraunces 衬线体，说明设计时想要"有性格的展示字"；但 tokens 里 `--font-display` 是系统栈，实际渲染出来的是 PingFang / 微软雅黑。这是整套 UI 里最可惜的一处落差——**它看起来像"没做完"，而不是"选择了克制"**。要么真用，要么删干净。

**模板感**：首页四个"图左文右 / 文左图右"的 section 是通用落地页结构，本身不算错；问题是配图跨页复用——`generated-social-campus` 同时出现在首页"动态"区块和动态广场 Hero，`generated-study-partner` 同时出现在首页"学习搭子"区块和学习搭子 Hero。同一个用户在两页看到同一张 AI 图，会立刻意识到"这是模板"。

**克制**：管理端紫、学生端蓝，各自都成立；合起来像两家公司的产品。不必强行统一，但至少让两端的圆角、间距、字号阶梯用同一套数值。

**Remove one accessory**：首页"学习搭子"区块里那行"**0** 道错题待复习"。一个巨大的 0 出现在最有说服力的位置，既不构成信息，也打断阅读。删掉它，或换成"今日已有 N 位同学找到搭子"。

---

## What works

这些是下一轮迭代要保住的：

1. **tokens 体系**：语义变量、明暗双主题、4pt 间距、OKLCH 深色色板——比大多数毕设手写颜色规范。
2. **无障碍底子**：图片全有 alt、图标按钮全有 `aria-label`、可见焦点环、`prefers-reduced-motion` 有响应。C1 只是 token 取值问题，不是意识问题。
3. **文案声音统一**：标题有人格，空态有引导（"今天想聊点什么？"配 5 个建议问题），这是全站最像"产品"的一层。
4. **3D 校园**：真的能走、能看、能进房间，是全项目最强的差异化。
5. **管理端"待办工作台"**：把 7 类审核队列做成可点击的数字入口，信息架构是对的——这是后台最容易被忽略、也最能体现产品思维的地方。
6. **管理智能助手**：用自然语言查"目前有多少待审核活动"，回答带一张可跳转的"待办快照"卡。这是全项目最有想象力的功能。
7. **实拍图策略**：闲置和失物用真实照片（台灯、保温杯、跑鞋、折叠伞），比 AI 生成图可信得多，也统一。
8. **闲置卡片的信息完整度**：图 + 在架/可预约徽章 + 标题含地点 + 分类 + 期望换物，一条卡片把交易决策需要的信息给全了。

---

## Platform notes

- **Web 应用，不是原生 App**：本次只套 HIG 的原则层（无障碍、色彩、字体、布局、文案），**没有**套 tab bar / sheet / menu bar 等 Apple 平台控件惯例。管理端表格密度、学生端顶部导航都是 Web 惯例，不构成问题。
- **深色主题手动切换**：`dark-mode.md` 建议"避免应用级外观开关"，但那是针对原生 App 跟随系统设置而言。Web 产品提供主题切换是常见做法，**不必改**；建议补一条 `prefers-color-scheme` 作为首次访问的默认值，尊重系统偏好。
- **移动端 390 无底部导航**：靠汉堡抽屉承载全部导航，可用但不顺手。若时间允许，建议补一个 5 项底部 tab（首页 / 活动 / 闲置 / 消息 / 我的），这是移动端收益最大的一处结构改动。
- **管理端桌面优先**：1440 下侧栏 240px + 内容区，表格行高 51px，密度合理，不需要做移动适配。

---

## 数据与内容准备（不是 UI 缺陷，但直接决定答辩观感）

这一节独立出来，因为它们的修复不在 CSS 里，而在数据库和种子脚本里。**在答辩场景下，它们比任何一条 UI finding 都更影响观感。**

### D1. 活动数据的"演示死结"

142 条优质活动全部"已结束"，13 条未来活动全部"待审核"，学生端因此 total = 0。这是首页最大一块空白和管理端 8 连拍审核卡片的共同根因。

**最小修复**：让管理员把那 13 条点通过——学生端立刻出现 13 条 12-07~12-10 的活动。**更好的修复**：改这 13 条的标题/描述/分类，让它们不再同名同文（SQL 见实施方案）。

### D2. 种子内容大面积重复

- 动态广场：多条帖子的第二段正文完全相同——"最近总在图书馆和教学楼两头跑，今天终于换了个节奏。"
- 互助问答：126 条全部"1 回答 / 待采纳"，摘要全部以"希望了解原因，后面遇到相近的情况能自己判断。"结尾。
- 活动审核：13 条同名"期末复习笔记交流"，同一张图、同一段描述。
- 时间：大量"1 个月前""2 个月前""3 个月前"，没有一条本周内容。

这些是生成脚本的模板复用导致的。答辩前至少要做一次"去重 + 换近 7 天时间"的清洗。

### D3. 存在真实乱码数据

`message` 表 id=25 的内容是 `收到互评：5星 - ?????,????`，十六进制确认存的就是问号字节（不是前端渲染问题），是种子导入时的编码事故。消息中心页面因此显示一条明显的乱码。建议清洗 `message` 表中含连续 `?` 的记录。

### D4. 24 个用户里 23 个"从未登录"

用户管理页一整屏"从未登录"，只有 id=76 有登录记录。演示"活跃度"时会被问到。建议给 10–15 个用户补近 30 天的登录时间，让看板的 30 天趋势图有形状。

---

## 结论

**评级：Critical issues**——1 个系统级无障碍缺陷（C1，改两个 hex 值即可），7 个 High 里有 4 个（H2、H4、H5、H6）是"真实数据一填就露"的，2 个（H1、H7）是"最后一公里没做完"。

好消息是：**没有一条需要重做设计**。C1 是 token 替换，H2 是一个 `filter`，H5 是一个 `aspect-ratio`，H6 是 10 分钟的数据操作，H1 是一个函数。这套 UI 的问题密度不低，但单条修复成本极低——这正是"底子好、收尾没做完"的典型形态。

按实施方案的 P0 走完（约 1 天），评级可以从 Critical issues 提到 Good；P1 走完（约 3 天），可以到 Excellent 的门槛——前提是把 3D 校园这个记忆点真正提到台前。
