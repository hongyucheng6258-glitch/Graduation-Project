# 梧桐校园 Ai-campus · UI 优化实施方案

> 配套文档：`UI设计审查报告.md`（v2 · 真实数据全量）。
> 本文件只讲**怎么改**：按优先级排列，每条给出文件路径、可直接粘贴的代码或 SQL、验收方式。
> 环境：Docker 已启动，学生端 `http://127.0.0.1:15173/`、管理端 `http://127.0.0.1:15174/admin/`、后端 `http://127.0.0.1:18080/api/`。

---

## 一、总览

| 优先级 | 目标 | 条目 | 预估 | 完成后效果 |
|---|---|---|---|---|
| **P0** | 答辩前必须做完 | 6 项 | 0.5–1 天 | 消除 Critical，活动模块不再是空的，英文枚举与乱码消失 |
| **P1** | 真实数据下的观感 | 6 项 | 3–5 天 | 深色、移动端、详情页、管理端首页全部可用 |
| **P2** | 打磨与工程 | 6 项 | 1 周 | 字体、资产、术语、空值统一，产物变干净 |

**建议顺序**：P0 全部 → 重新截图验收 → P1 里先做活动数据与移动端 → 其余按时间取舍。

---

## 二、P0：答辩前必须完成

### P0-1 对比度 token（5 分钟，改 2 行）

**文件**：`web/frontend/student/src/styles/tokens.css`、`web/frontend/admin/src/styles/tokens.css`

```css
/* student/src/styles/tokens.css 第 15 行 */
--ink-3: #5B6878;   /* 原 #6C7B8B：3.92:1 → 5.14:1（paper） */

/* admin/src/styles/tokens.css 第 15 行 */
--ink-3: #5F5B70;   /* 原 #767187：4.28:1 → 5.96:1（paper） */
```

**注意**：`--ink-3` 同时用于占位符、时间、说明文字，改完要目视检查一遍"会不会显得太重"。如果觉得过重，退一档到 `#64707F`（paper 4.63:1，刚好达标），但不要回到原来的值。

**验收**：改完跑一次对比度脚本（见第六节），所有 `--ink-3` 场景不低于 4.5:1。

---

### P0-2 打通活动数据（10 分钟，一段 SQL）

这是本次审查发现的最高优先级事项：学生端活动列表 total=0，而库里有 164 条活动。

**根因**：学生端只查 `audit_status=1 且 status 为 0 或 1`；142 条已结束（status=2）不可见，13 条未来活动全部 `audit_status=0`（待审核）。

**执行方式**：登录管理端逐条通过也可以，但 13 条标题全同名，观感差。建议直接跑下面这段 SQL（先备份）。

```sql
-- 0. 备份（务必先跑）
CREATE TABLE IF NOT EXISTS activity_bak_20261207 AS SELECT * FROM activity;

-- 1. 清洗分类：把不在前端 6 个枚举里的值归一
-- 前端枚举：学习交流 / 体育运动 / 文艺娱乐 / 志愿服务 / 竞赛组队 / 其他
UPDATE activity SET category='体育运动' WHERE category IN ('体育竞技','体育');
UPDATE activity SET category='文艺娱乐' WHERE category='文艺演出';
UPDATE activity SET category='学习交流' WHERE category IN ('学术讲座','学习');
UPDATE activity SET category='志愿服务' WHERE category='志愿';
UPDATE activity SET category='其他'     WHERE category IN ('社团活动','社交');
```

第二段 SQL（活动改造）见下一节，先确认第一段执行后分类分布正常：

```sql
SELECT category, COUNT(*) FROM activity GROUP BY category;
```

### P0-2b 改造 10 条待审活动（10 分钟）

把 13 条待审里的 10 条改成不同活动并直接通过，保留 3 条待审用于现场演示"审核 → 学生端可见"。

```sql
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

-- 保留的 3 条待审也换成不同内容，方便演示审核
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
```

**跑完立刻验证**：

```bash
curl -s -H "Authorization: Bearer 4372f5ed-ac92-423d-8add-f3bec93df80d" \
  "http://127.0.0.1:18080/api/activity/list?pageNum=1&pageSize=12" | head -c 300
```

应返回 10 条左右。学生端首页活动区、活动列表立刻有内容。

**为什么用 `DATE_ADD(CURDATE(), ...)`**：日期相对执行日，答辩前一天执行即可，不会因为日期推移而过期。

**关于封面图**：13 条待审共用同一张 base64 图（研讨室照），改标题后审核页仍是同一张缩略图。想彻底解决，把其中几条的 `images` 置空：

```sql
UPDATE activity SET images=NULL WHERE id IN (492,494,496,498,501);
```

前端 `List.vue` 有 `WtEventArt` 兜底，会按分类生成不同插图，视觉立刻多样。但详情页 `Detail.vue` 在 `images` 为空时显示"暂无图片"，需要同步把 `WtEventArt` 加进详情页（见 P1-4）。

---

### P0-3 错误提示中文化 + 去重（30 分钟）

**文件**：`web/frontend/student/src/utils/request.js`（管理端 `admin/src/api/request.js` 同款逻辑，一并改）

```js
// 1) 文件顶部加映射函数
function friendlyMessage(error) {
  const biz = error.response?.data
  if (biz?.message) return biz.message
  if (!error.response) return '网络连接中断，请检查网络后重试'
  const s = error.response.status
  if (s === 401) return null
  if (s === 403) return '没有权限执行这个操作'
  if (s === 404) return '内容不存在或已被删除'
  if (s >= 500) return '服务暂时不可用，请稍后重试'
  return '操作没有完成，请稍后重试'
}

// 2) 替换响应错误分支
(error) => {
  const message = friendlyMessage(error)
  if (message && !error.config?.silent) {
    ElMessage({ message, type: 'error', grouping: true, duration: 3000, showClose: true, offset: 84 })
  }
  handleResponseAction(error.response?.data?.code, error.response?.status, error.config)
  error.code = error.response?.data?.code ?? error.response?.status ?? error.code ?? -1
  error.message = message || '请求失败'
  return Promise.reject(error)
}
```

三个关键点：

- `grouping: true`：相同文案只显示一条，解决 7 条 500 堆叠；
- `offset: 84`：toast 下移到 64px header 之下，不再盖住导航；
- 401 返回 `null`：交给既有的 `handleAuthExpired` 跳登录，不弹错误。

**验收**：停掉后端（`docker stop ai-campus-docker-backend-1`），刷新首页，应只看到一条"服务暂时不可用，请稍后重试"，且不遮挡导航。

---

### P0-4 举报类型枚举映射（10 分钟）

**文件**：`web/frontend/admin/src/views/report/ReportList.vue` 第 39 行

```html
<!-- 改前 -->
<el-table-column prop="reasonType" label="举报类型" width="100" />

<!-- 改后 -->
<el-table-column label="举报类型" width="110">
  <template #default="{ row }">{{ REASON_LABEL[row.reasonType] || row.reasonType || '—' }}</template>
</el-table-column>
```

```js
// script setup 里加
const REASON_LABEL = {
  spam: '广告引流', abuse: '辱骂攻击', fraud: '诈骗',
  porn: '色情低俗', privacy: '侵犯隐私', other: '其他',
}
```

顺手把同页三处一起修：

```html
<!-- 举报原因：加 tooltip -->
<el-table-column prop="reason" label="举报原因" min-width="220" show-overflow-tooltip />

<!-- 被举报对象：有标题显示标题，没有则显示类型 + ID -->
<el-table-column label="被举报对象" width="120">
  <template #default="{ row }">{{ row.targetTitle || `#${row.targetId}` }}</template>
</el-table-column>

<!-- 处置结果：空值给破折号 -->
<el-table-column label="处置结果" width="110">
  <template #default="{ row }">{{ row.result || '—' }}</template>
</el-table-column>
```

---

### P0-5 问答时间去掉 ISO 的 T（5 分钟）

**文件**：`web/frontend/student/src/views/qa/Detail.vue` 第 17 行、第 35 行

```js
// utils/format.js 里加一个（没有就新建）
export const fmtDateTime = (s) => String(s || '').replace('T', ' ').slice(0, 16)
```

```html
<!-- 模板里 -->
<span>🕐 {{ fmtDateTime(question.createTime) }}</span>
<span class="time">{{ fmtDateTime(a.createTime) }}</span>
```

顺手统一术语：列表页"待采纳"与详情页"待答"是同一状态，二选一（建议"待采纳"，更准确）。

---

### P0-6 清洗乱码消息（5 分钟）

`message` 表 id=25 的内容是 `收到互评：5星 - ?????,????`，十六进制确认库里存的就是问号字节。

```sql
-- 先看还有多少条
SELECT id, title, content FROM message WHERE content REGEXP '\\?{3,}' LIMIT 20;

-- 单条修复
UPDATE message SET content='收到互评：5 星，评价内容暂时不可用' WHERE id=25;
```

如果有多条，按同样方式补一句可读文案，不要留问号。

---

## 三、P1：真实数据下的观感

### P1-1 深色模式图片亮度（1 小时）

**文件**：`web/frontend/student/src/styles/` 下新建 `dark-media.css`，或在 `tokens.css` 的深色块后追加。

```css
[data-theme="dark"] img.content-photo__image,
[data-theme="dark"] .hero-media img,
[data-theme="dark"] .gallery img,
[data-theme="dark"] .event-cover img,
[data-theme="dark"] .idle-cover img {
  filter: brightness(.88) contrast(1.04) saturate(.95);
}

/* 图片容器内描边，重建边界 */
[data-theme="dark"] .content-photo,
[data-theme="dark"] .gallery {
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .06);
}
```

**验收**：深色闲置列表里那 12 张白底实拍图不再"发光"，卡片和背景之间能看出层次。

---

### P1-2 字号阶梯（1 小时）

**文件**：`student/src/styles/tokens.css` 第 78–79 行

```css
--fs-display: 2.25rem;   /* 36px 保持 */
--fs-h1: 1.75rem;        /* 28px 保持 */
--fs-h2: 1.375rem;       /* 22px 保持 */
--fs-h3: 1.125rem;       /* 18px 保持 */
--fs-body: .9375rem;     /* 15px 保持 */
--fs-sm: .875rem;        /* 14px，原 13px */
--fs-xs: .8125rem;       /* 13px，原 12px */
--fs-cap: .75rem;        /* 12px，原 11px */
```

```css
/* MainLayout.vue */
.header-brand small { font-size: 10px; letter-spacing: .12em; }  /* 原 8px */
.nav-group { font-size: 11px; }                                  /* 原 10px */
.text-btn { font-size: 12px; min-height: 28px; }                 /* 原 11px / 24px */
```

管理端同步改 `admin/src/styles/tokens.css` 的 `--fs-sm / --fs-xs / --fs-cap`。

---

### P1-3 移动端顶栏与首屏（半天）

**文件**：`student/src/layout/MainLayout.vue`

```css
@media (max-width: 760px) {
  /* 顶栏只留品牌 + 搜索 + 汉堡 */
  .header-brand small { display: none; }
  .top-actions .wt-theme,
  .top-actions .header-publish,
  .top-actions .header-avatar { display: none; }

  /* 汉堡点击区不小于 44 */
  .icon-btn.mobile-menu {
    min-width: 44px; min-height: 44px;
    display: inline-flex; align-items: center; justify-content: center;
  }
}
```

发布入口移到抽屉顶部（抽屉已有导航项，加一个"发布"主按钮），主题切换也进抽屉。

**首页 Hero 压缩**（`views/home/Home.vue` 对应样式）：

```css
@media (max-width: 760px) {
  .hero-card { min-height: 0; padding: 24px 20px; }
  .hero-media { display: none; }        /* 或 height: 180px; object-fit: cover */
  .hero-title { font-size: 1.75rem; }   /* 原 2.6rem 在 390 下占三行 */
}
```

**动态广场移动端**：Hero 卡压到 200px 以内；三个发布入口（标题右"发布动态"、Hero 内"分享此刻"、发布框"发动态"）只保留发布框那一个。

---

### P1-4 详情页主图与页尾（半天）

**文件**：`student/src/views/idle/Detail.vue`

```html
<!-- 去掉固定 height -->
<el-carousel :arrow="detailImages.length > 1 ? 'hover' : 'never'">
```

```css
.gallery { border-radius: 12px; overflow: hidden; background: var(--surface-2); }
.gallery :deep(.el-carousel__container) { aspect-ratio: 4 / 3; height: auto !important; }
.gallery :deep(img) { object-fit: cover; }
```

失物详情、活动详情同款处理。

**补相关内容**（可选但收益大）：详情页底部加"同分类的 3 条"，复用列表卡片组件，查询时带 `category` 并排除当前 id。页尾 300–550px 空白立刻变成动线。

**顺带**：`Detail.vue` 在 `images` 为空时，把 `el-empty` 换成 `<WtEventArt :item="item" />`，与列表页保持一致（配合 P0-2 的置空图片方案）。

---

### P1-5 活动列表加"往期回顾"（半天）

**文件**：`student/src/views/activity/List.vue`

后端列表接口目前只返回 `status` 为 0 或 1。让 142 条历史活动可见，两个选择：

1. **后端加参数**（推荐）：`/api/activity/list?scope=past` 查 `status=2 AND audit_status=1`，按 `start_time DESC`；
2. **前端加 tab**：`进行中 / 往期回顾`，切到往期时传 `scope=past`。

空态也要改。现在首页和列表页的空态是一条灰条"该分类暂无活动"。改成复用 `EmptyBox`（支持 slot）：

```html
<EmptyBox v-if="!list.length" description="这个分类还没有活动">
  <el-button type="primary" @click="$router.push('/activity/publish')">发布一个活动</el-button>
</EmptyBox>
```

---

### P1-6 管理端审核页默认待审 + 内容管理补动作（1 天）

**审核页**（`admin/src/views/audit/` 下对应组件）：

1. 进入页面时默认选中"待人工审核"（侧栏徽章是待审数，落地页应与之对应）；
2. 两套筛选统一：保留"活动/闲置/失物/动态/搭子"的 segment，把顶部的"全部内容/待人工审核"胶囊改成同一行右侧的开关，样式与 segment 一致。

**内容管理**（`admin/src/views/content/ContentList.vue`）：

```html
<!-- 操作列从"—"改成真实动作 -->
<el-table-column label="操作" width="140" fixed="right">
  <template #default="{ row }">
    <el-button link type="primary" @click="toggle(row)">{{ row.status === 1 ? '下架' : '恢复' }}</el-button>
    <el-button link type="danger" @click="remove(row)">删除</el-button>
  </template>
</el-table-column>
```

"作者 ID"改成 `昵称（学号）`：后端列表接口 join `user` 表补 `authorName` / `authorNo` 两个字段，前端直接渲染。这条改动小但观感提升明显——运营看 `76` 完全不知道是谁。

---

## 四、P2：打磨与工程

### P2-1 字体二选一（半天）

现状：两个 `index.html` 都预加载 `Fraunces` + `Plus Jakarta Sans`，`src` 里零使用。

**方案 A（推荐，成本低收益高）**：真用起来。

```css
/* student/src/styles/tokens.css */
--font-display: "Fraunces", "Songti SC", Georgia, serif;
```

只用在 H1、section 标题、3D 校园的 hero 文案上（约 6 处），正文保持系统栈。衬线标题 + 无衬线正文是当下最稳的"有性格"组合。

**方案 B**：删掉两处 `<link>` 和 `preconnect`，全站系统栈，首屏少两个跨域请求。

**不要停在中间**——现在的状态是付了字体的成本，没拿到字体的收益。

### P2-2 清理 public 资产（半小时）

```bash
mkdir -p design-assets/images-master
mv web/frontend/student/public/images/*.png design-assets/images-master/
```

移动前先核对：`src` 中引用的只有 7 个 `.webp` + 8 个 `.jpg`，PNG 全部无引用。移完跑一次 `npm run build`，确认没有 404。预计 `dist` 从 16MB 降到 1–2MB。

### P2-3 术语与格式统一（半天）

新建 `student/src/constants/copy.js`：

```js
export const QA_STATUS = { 0: '待采纳', 1: '已采纳' }
export const viewUnit = (n) => `${n} 次浏览`
export const fmtDateTime = (s) => String(s || '').replace('T', ' ').slice(0, 16)
export const fmtDate = (s) => String(s || '').slice(0, 10)
```

把散落在各页的"待答/待采纳""浏览/次浏览"、时间格式统一到常量。管理端同样建一份。

### P2-4 问答标题去蓝（半小时）

`views/qa/List.vue`：标题从 `color: var(--brand)` 改成 `color: var(--ink)`，hover 时变品牌蓝。蓝色只留给"我要提问"按钮和真正可点的操作。

### P2-5 个人中心重排（半天）

1. 无图动态不要灰底山形占位，改成纯文字卡（浅色底 + 两行正文 + 话题标签）；
2. "学习进度 0/0/0" 在 0 值时折叠进用户卡统计区，不单独占一块；
3. "我的近期发布"与"学习进度"调换顺序，让 0 值块沉到底部。

### P2-6 管理端图表补标签（1 小时）

```js
// 柱状图
series: [{ type: 'bar', label: { show: true, position: 'top', color: p.ink2 } }]

// 环形图中心放总数
graphic: { type: 'text', left: 'center', top: 'center', style: { text: String(total), fill: p.ink } }
```

---

## 五、答辩演示动线（建议 5 分钟脚本）

这条动线把"审核闭环"讲成产品故事，而不是逐个页面翻：

1. **学生端登录**（`2021001 / 123456`，验证码是算术题）→ 首页。第一眼看到的是**有内容的活动区**（P0-2 之后），不是灰条。
2. **点一个活动 → 报名**。展示报名反馈、名额进度。
3. **切到"闲置互换"** → 点一张实拍卡片 → 详情页（P1-4 之后主图撑满）→ 发起预约。
4. **切管理端登录**（`admin / admin123`）→ 看板。念一句"79 条待审，7 类队列"。
5. **点"活动审核"**（P1-6 之后默认落在待审）→ 通过一条刚才保留的"冬季衣物捐赠收集"→ **回到学生端刷新，活动出现在列表里**。这是全场最有说服力的一步：证明双端是真的打通的。
6. **打开管理智能助手**，问"目前有多少待审核活动？"→ 回答带一张可跳转的待办快照卡。
7. **打开 3D 校园**，走两步。这是记忆点，放在最后收尾。

如果时间只够演示 2 分钟：只走第 1、5、7 步。

---

## 六、验收清单

### 6.1 对比度

覆盖：首页说明文字、列表卡片的时间与浏览量、管理端表格次要列、表单占位符。P0-1 改完后应全部不低于 4.5:1。可用 `getComputedStyle` 逐节点取色后按 WCAG 公式计算，脚本在 `/tmp/audit-contrast.mjs` 有现成版本。

### 6.2 数据

```sql
-- 学生端可见活动数（应为 10 条左右）
SELECT COUNT(*) FROM activity WHERE audit_status=1 AND status IN (0,1);
-- 分类是否都在 6 个枚举内（应为 0）
SELECT COUNT(*) FROM activity WHERE category NOT IN ('学习交流','体育运动','文艺娱乐','志愿服务','竞赛组队','其他');
-- 待审是否还剩 3 条（用于演示）
SELECT COUNT(*) FROM activity WHERE audit_status=0 AND status=0;
```

### 6.3 页面

| 检查项 | 通过标准 |
|---|---|
| 首页（浅/深/移动） | 活动区有卡片；移动端 Hero 不超过 260px；顶栏不超过 3 个可见控件 |
| 闲置列表 | 12 张卡片，分页正常，深色下图片不刺眼 |
| 闲置详情 | 主图撑满容器，无两侧灰边；页尾有相关内容 |
| 动态广场 | 移动端第一屏能看到至少一条动态 |
| 互助问答详情 | 时间显示 `2026-11-03 00:23`，无 `T` |
| 管理端举报 | 无 `other`，原因可完整查看 |
| 管理端审核 | 默认待审；两套筛选风格一致 |
| 管理端内容管理 | 有下架/恢复动作；作者显示昵称 |
| 断网状态 | 只弹一条中文提示，不遮导航 |

---

## 七、不建议做的事

1. **不要为统一双端品牌色大改管理端**。紫色后台 + 蓝色前台各自成立，答辩时没人会并排比对；把时间花在 P0/P1 上。
2. **不要重写桌面导航结构**。7 个导航项在 1240px 容器里放得下（实测最右 `right=726`，搜索框 `left=837`），v1 报告里的"导航溢出"是 toast 遮挡造成的误判，已删除。
3. **不要给深色模式再做一套开关逻辑**。现在的主题切换是 Web 惯例，保留即可；只需补 `prefers-color-scheme` 作为首次默认。
4. **不要把 3D 校园设成首页自动进入**。它是重资产，首屏加载会拖慢；保持"点击进入"，但把入口从图片覆盖条提到主按钮旁边。
5. **不要为了看起来高级引入第二套 UI 组件库**。Element Plus + 自研 `wt-*` 组件已经够用，混库只会让圆角和间距更难统一。

---

## 附：改动文件清单

| 文件 | 改动 | 优先级 |
|---|---|---|
| `student/src/styles/tokens.css` | `--ink-3`、字号阶梯 | P0 / P1 |
| `admin/src/styles/tokens.css` | `--ink-3`、字号阶梯 | P0 / P1 |
| `student/src/utils/request.js` | friendlyMessage + grouping + offset | P0 |
| `admin/src/api/request.js` | 同款错误处理 | P0 |
| `student/src/views/qa/Detail.vue` | 时间格式化、术语统一 | P0 |
| `admin/src/views/report/ReportList.vue` | 枚举映射、tooltip、空值 | P0 |
| 数据库 `activity` 表 | 分类归一、10 条活动改造、3 条保留待审 | P0 |
| 数据库 `message` 表 | 清洗乱码 | P0 |
| `student/src/layout/MainLayout.vue` | 移动端顶栏、字号 | P1 |
| `student/src/views/home/Home.vue` | 移动端 Hero、空态 | P1 |
| `student/src/views/idle/Detail.vue` | 主图比例、相关推荐、WtEventArt 兜底 | P1 |
| `student/src/views/activity/List.vue` | 往期 tab、空态按钮 | P1 |
| `admin/src/views/audit/` | 默认待审、筛选统一 | P1 |
| `admin/src/views/content/ContentList.vue` | 操作列、作者信息 | P1 |
| 两个 `index.html` | 字体决策 | P2 |
| `student/public/images/` | 移出无引用 PNG | P2 |
