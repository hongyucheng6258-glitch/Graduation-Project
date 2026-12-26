<template>
  <div>
    <!-- 页头 -->
    <div class="page-head">
      <div>
        <h1>{{ cfg.title }}</h1>
        <p class="desc">{{ cfg.desc }}</p>
      </div>
      <div class="page-head-actions">
        <RouterLink v-if="focusedId" class="btn btn-ghost btn-sm" :to="{ path: `/audit/${props.type}`, query: returnQuery }">
          {{ returnQuery.view === 'pending' ? '返回待审列表' : '返回审核列表' }}
        </RouterLink>
        <div v-else class="view-tabs" role="tablist" aria-label="审核范围">
          <button type="button" role="tab" class="view-tab" :class="{ active: viewMode === 'pending' }"
            :aria-selected="viewMode === 'pending'" @click="switchView('pending')">待人工审核</button>
          <button type="button" role="tab" class="view-tab" :class="{ active: viewMode === 'all' }"
            :aria-selected="viewMode === 'all'" @click="switchView('all')">全部内容</button>
        </div>
        <button class="btn btn-ghost btn-sm" :disabled="loading" @click="load">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>
          刷新
        </button>
      </div>
    </div>

    <nav class="review-type-nav" aria-label="审核分类">
      <RouterLink v-for="(category, key) in CFG" :key="key" class="review-type"
        :class="{ selected: props.type === key }"
        :to="{ path: `/audit/${key}`, query: { view: viewMode } }">
        {{ category.label }}
      </RouterLink>
    </nav>

    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon class="audit-error" />

    <!-- 审核卡片列表 -->
    <div v-loading="loading" class="review-list" :class="{ 'review-list--focused': focusedId }">
      <article v-for="row in list" :key="row.id" class="review-card"
        :class="{ 'has-cover': firstValidImage(row) && !imageErrors[row.id] }">
        <div class="review-body">
          <div class="review-tags">
            <span class="tag tag-brand">{{ cfg.label }}</span>
            <span class="tag" :class="statusClass(row.auditStatus)">{{ statusText(row.auditStatus) }}</span>
            <span class="tag" :class="riskClass(row.aiRiskLevel)">{{ riskText(row.aiRiskLevel) }}</span>
          </div>
          <h2>{{ displayTitle(row) }}</h2>
          <div class="review-meta">
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              {{ formatTime(row.createTime) }}
            </span>
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              {{ sourceText[row.auditSource] || '人工' }}
            </span>
            <span>#{{ row.id }}</span>
          </div>
          <div v-if="props.type === 'activity'" class="review-fields">
            <span v-if="row.category" class="review-field"><span class="field-label">分类</span> <span>{{ row.category }}</span></span>
            <span v-if="row.location" class="review-field"><span class="field-label">地点</span> <span>{{ row.location }}</span></span>
            <span v-if="row.startTime" class="review-field"><span class="field-label">开始</span> <span>{{ formatTime(row.startTime) }}</span></span>
            <span v-if="row.endTime" class="review-field"><span class="field-label">结束</span> <span>{{ formatTime(row.endTime) }}</span></span>
            <span v-if="row.signupDeadline" class="review-field"><span class="field-label">报名截止</span> <span>{{ formatTime(row.signupDeadline) }}</span></span>
            <span v-if="row.maxMembers != null" class="review-field"><span class="field-label">人数上限</span> <span>{{ row.maxMembers || '不限' }}</span></span>
          </div>
          <p v-if="row.loadingPictures" role="status">正在读取审核图片…</p>
          <p v-if="row.previewError" role="alert">部分图片加载失败，请刷新后再审核。</p>
          <p v-if="displayDesc(row)" class="review-desc">{{ displayDesc(row) }}</p>

          <!-- AI 预审建议 -->
          <div v-if="row.aiRiskLevel !== null && row.aiRiskLevel !== undefined && row.aiAuditReason" class="ai-pre">
            <div class="ai-pre-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="ai-pre-body">
              <b>AI 预审：{{ riskText(row.aiRiskLevel) }}</b>
              {{ row.aiAuditReason }}
            </div>
          </div>
        </div>

        <div v-if="firstValidImage(row) && !imageErrors[row.id]" class="review-cover">
          <el-image :src="firstValidImage(row)" fit="contain"
                    :preview-src-list="normalizeImages(row)" @error="imageErrors[row.id] = true" />
        </div>

        <!-- 操作 -->
        <div class="review-actions">
          <button v-if="row.auditStatus !== 1" class="btn btn-primary btn-sm" :disabled="acting || row.loadingPictures" @click="pass(row)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>
            通过
          </button>
          <button v-if="row.auditStatus !== 2" class="btn btn-ghost-danger btn-sm" :disabled="acting" @click="openReject(row)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            驳回
          </button>
        </div>
      </article>

      <div v-if="!loading && !loadError && list.length === 0" class="empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 12l2 2 4-4"/><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z"/></svg>
        <b>暂无内容</b>
        <p>{{ viewMode === 'all' ? '当前分类下还没有任何内容' : '当前视图下没有待处理的数据' }}</p>
      </div>
    </div>

    <el-pagination v-if="total > pageSize" v-model:current-page="pageNum" :total="total" :page-size="pageSize"
                   class="review-pager" layout="total, prev, pager, next" :pager-count="5" small @current-change="changePage" />

    <!-- 驳回理由弹窗 -->
    <el-dialog v-model="rejectVisible" title="驳回原因" width="420px" class="audit-reject-dialog">
      <el-input v-model="rejectReason" type="textarea" :rows="3"
                aria-label="驳回原因（必填）" placeholder="必填，将随消息通知作者" maxlength="255" />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="acting" @click="reject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { useAdminPendingStore } from '../../store/adminPending'
import { listPage } from '../../layout/adminNavigation.mjs'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { auditPicture, auditAll, auditList, auditPass, auditReject, auditRecordDetail } from '../../api/audit'
import { formatTime } from '../../utils/date'
import { pictureId, normalizeImages, firstValidImage } from '../../utils/image'
import { searchRecordId } from '../../utils/searchQuery.mjs'

const pending = useAdminPendingStore()

const props = defineProps({
  type: { type: String, required: true }
})
const route = useRoute()
const router = useRouter()
const focusedId = computed(() => searchRecordId(route.query.record))
const returnQuery = computed(() => ({
  view: route.query.view === 'all' ? 'all' : 'pending',
  page: typeof route.query.page === 'string' ? route.query.page : undefined
}))
let requestVersion = 0

const CFG = {
  activity: { label: '活动', title: '活动审核', desc: '校园活动发布审核 · 内容安全与合规校验' },
  idle: { label: '闲置', title: '闲置审核', desc: '闲置物品发布审核 · 交易信息与违规校验' },
  lostfound: { label: '失物', title: '失物招领审核', desc: '失物招领信息审核 · 真实性校验' },
  post: { label: '动态', title: '动态审核', desc: '校园动态发布审核 · 社区内容治理' },
  partner: { label: '搭子', title: '搭子审核', desc: '学习搭子发布审核 · 信息真实性与合规校验' }
}
const cfg = computed(() => CFG[props.type] || CFG.idle)
const sourceText = { manual: '人工', ai: 'AI 自动', ai_manual: 'AI+人工' }

const viewMode = ref('pending')
const list = ref([])
const pageNum = ref(1)
const pageSize = 8
const total = ref(0)
const loading = ref(false)
const loadError = ref('')
const acting = ref(false)
const rejectVisible = ref(false)
const rejectReason = ref('')
const currentRow = ref(null)
const imageErrors = ref({})

function statusText(s) {
  return ['待审核', '已通过', '已驳回'][s] || '未知'
}
function statusClass(s) {
  return ['tag-warning', 'tag-success', 'tag-error'][s] || 'tag-neutral'
}
function riskText(r) {
  if (r === null || r === undefined) return '未评估'
  return ['低风险', '中风险', '高风险'][r] || '未评估'
}
function riskClass(r) {
  if (r === null || r === undefined) return 'tag-neutral'
  return ['tag-success', 'tag-warning', 'tag-error'][r] || 'tag-neutral'
}

function displayTitle(row) {
  if (props.type === 'partner') return row.subject || '未填写科目'
  return row.title || row.content || ''
}
function displayDesc(row) {
  if (props.type === 'partner') {
    const parts = []
    if (row.goal) parts.push('目标：' + row.goal)
    if (row.schedule) parts.push('时间：' + row.schedule)
    if (row.intro) parts.push(row.intro)
    if (row.contact) parts.push('联系：' + row.contact)
    return parts.join(' ｜ ')
  }
  return row.description || row.content || ''
}

function handleViewChange(view) {
  // view 始终写进 URL：默认进入页面时地址栏没有 view 参数，
  // 若切到"全部"时仍把它省略，router.replace 会视为同一地址而不触发 watch，界面看起来没反应。
  const query = { ...route.query, view, page: undefined }
  router.replace({ query })
}

/** 审核范围切换（待审 / 全部） */
function switchView(view) {
  if (viewMode.value === view) return
  handleViewChange(view)
}

async function loadReviewImages(row, urls, version) {
  row.loadingPictures = true
  for (const url of urls) {
    if (version !== requestVersion) return
    const id = pictureId(url)
    try {
      const src = id ? await auditPicture(id) : url
      if (version === requestVersion) {
        row.imageList.push(src)
        imageErrors.value[row.id] = false
      }
    } catch {
      if (version === requestVersion) row.previewError = true
    }
  }
  row.loadingPictures = false
}

async function load() {
  const version = ++requestVersion
  const recordId = focusedId.value
  loading.value = true
  loadError.value = ''
  if (recordId) list.value = []
  try {
    const requestFn = viewMode.value === 'all' ? auditAll : auditList
    const hasDetailApi = props.type === 'idle' || props.type === 'activity'
    const res = recordId && hasDetailApi ? { list: [{ ...await auditRecordDetail(props.type, recordId), id: recordId }], total: 1 }
      : await (recordId ? auditAll : requestFn)({ type: props.type, record: recordId, pageNum: pageNum.value, pageSize })
    if (version !== requestVersion) return
    imageErrors.value = {}
    list.value = res.list
    for (const row of list.value) {
      if (row.auditStatus === 1 && row.status !== 3) continue
      const urls = normalizeImages(row)
      if (!urls.some(pictureId)) continue
      row.images = null
      row.imageList = []
      loadReviewImages(row, urls, version)
    }
    total.value = res.total
  } catch (error) {
    if (version !== requestVersion) return
    list.value = []
    total.value = 0
    loadError.value = error.message || '无法读取审核记录，请刷新重试'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

async function pass(row) {
  acting.value = true
  try {
    await auditPass(props.type, row.id, row.auditStatus === 0)
    pending.refresh({ afterMutation: true })
    ElMessage.success('已通过，作者将收到通知')
    load()
  } finally {
    acting.value = false
  }
}

function openReject(row) {
  currentRow.value = row
  rejectReason.value = ''
  rejectVisible.value = true
}

async function reject() {
  if (!currentRow.value) return
  if (!rejectReason.value.trim()) {
    ElMessage.warning('请填写驳回理由')
    return
  }
  acting.value = true
  try {
    await auditReject(props.type, currentRow.value.id, rejectReason.value.trim(), currentRow.value.auditStatus === 0)
    pending.refresh({ afterMutation: true })
    ElMessage.success('已驳回，作者将收到通知')
    rejectVisible.value = false
    load()
  } finally {
    acting.value = false
  }
}

function scrollToListTop() {
  // 回到页面顶部：只把列表顶到吸顶栏下面会让页头按钮露出半截，看起来像悬空的小方块
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

async function changePage(page) {
  pageNum.value = page
  await load()
  scrollToListTop()
}

function resetAndLoad(page = 1) {
  const hadContent = list.value.length > 0
  list.value = []
  total.value = 0
  pageNum.value = page
  imageErrors.value = {}
  // 首次进入不滚动，切换分类/视图后回到列表顶部，避免停在上一屏的位置
  load().then(() => { if (hadContent) scrollToListTop() })
}
watch([() => props.type, () => route.query.view, focusedId, () => route.query.page], ([, view]) => {
  rejectVisible.value = false
  currentRow.value = null
  rejectReason.value = ''
  viewMode.value = view === 'all' ? 'all' : 'pending'
  resetAndLoad(focusedId.value ? 1 : listPage(route.query.page))
}, { immediate: true })
</script>

<style scoped>
.page-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: var(--s-3);
  flex-wrap: wrap; margin-bottom: var(--s-4);
}
.page-head h1 { font-family: var(--font-display); font-size: var(--fs-h1); font-weight: 650; margin-bottom: 4px; letter-spacing: -.01em; }
.page-head .desc { color: var(--ink-3); font-size: var(--fs-sm); }
.page-head-actions { display: flex; flex-wrap: wrap; gap: var(--s-2); align-items: center; }
.view-tabs { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 3px; border-radius: var(--r-sm); background: var(--surface-2); border: 1px solid var(--line); }
.view-tab {
  min-height: var(--control-hit-size); padding: 6px 13px; border: 0; border-radius: calc(var(--r-sm) - 2px);
  background: transparent; color: var(--ink-3); font: inherit; font-size: var(--fs-sm);
  cursor: pointer; transition: background .2s, color .2s;
}
.view-tab:hover { color: var(--ink); }
.view-tab.active { background: var(--surface); color: var(--brand-strong); font-weight: 650; box-shadow: var(--shadow-sm); }

.review-type-nav { display: flex; flex-wrap: wrap; gap: var(--s-2); margin-bottom: var(--s-4); }
.review-type {
  display: inline-flex; align-items: center; justify-content: center; min-height: var(--control-hit-size);
  min-width: 54px; padding: 6px 15px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface); color: var(--ink-2); font-size: var(--fs-sm); font-weight: 600;
}
.review-type:hover { border-color: var(--brand); background: var(--brand-soft); }
.review-type.selected { background: var(--brand); border-color: var(--brand); color: var(--brand-ink); }
.audit-error { margin-bottom: var(--s-4); }
.review-list { scroll-margin-top: 96px; display: flex; flex-direction: column; gap: var(--s-3); }
.review-card {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-3);
  padding: 16px 20px; background: var(--surface);
  border: 1px solid var(--line); border-radius: var(--r-md); box-shadow: var(--shadow-sm);
}
.review-card.has-cover { grid-template-columns: minmax(0, 1fr) minmax(148px, 20%); }
.review-cover { width: 100%; height: 160px; border: 1px solid var(--line); border-radius: var(--r-sm); overflow: hidden; background: var(--surface-2); }
.review-cover :deep(.el-image) { width: 100%; height: 100%; }
.review-body { min-width: 0; display: flex; flex-direction: column; gap: var(--s-2); overflow-wrap: anywhere; }
.review-body h2 { font-size: var(--fs-h3); line-height: 1.45; font-weight: 650; }
.review-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.review-meta { display: flex; gap: 6px 16px; flex-wrap: wrap; font-size: var(--fs-xs); color: var(--ink-3); }
.review-meta span { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
.review-meta svg { width: 14px; height: 14px; flex: none; }
.review-fields {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(154px, 100%), 1fr));
  gap: 8px 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface-2);
}
.review-field { display: flex; min-width: 0; flex-direction: column; color: var(--ink-2); line-height: 1.4; font-size: var(--fs-xs); }
.field-label { color: var(--ink-3); font-size: var(--fs-cap); font-weight: 500; margin-bottom: 3px; }
.review-desc { font-size: var(--fs-sm); color: var(--ink-2); line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.review-body > p[role="status"], .review-body > p[role="alert"] { font-size: var(--fs-sm); color: var(--ink-2); }
.review-body > p[role="alert"] { color: var(--error); }
.review-actions {
  grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end;
  gap: var(--s-3); border-top: 1px solid var(--line); padding-top: var(--s-3);
}
.review-actions .btn { min-width: 96px; }
.review-pager { display: flex; flex-wrap: wrap; margin-top: 16px; }

.ai-pre {
  display: flex; gap: var(--s-2); align-items: flex-start;
  padding: var(--s-3); border: 1px solid var(--info-line); border-radius: var(--r-sm); background: var(--info-soft);
}
.ai-pre-icon {
  width: 28px; height: 28px; border-radius: var(--r-xs); background: var(--info);
  color: var(--info-ink); display: grid; place-items: center; flex: none;
}
.ai-pre-icon svg { width: 15px; height: 15px; }
.ai-pre-body { min-width: 0; font-size: var(--fs-sm); color: var(--ink-2); line-height: 1.6; overflow-wrap: anywhere; }
.ai-pre-body b { display: block; color: var(--info-strong); font-weight: 650; }

.tag {
  display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: var(--r-pill);
  font-size: var(--fs-xs); font-weight: 600; white-space: nowrap; line-height: 1.4;
}
.tag::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: .85; }
.tag-brand { background: var(--brand-soft); color: var(--brand-strong); }
.tag-success { background: var(--success-soft); color: var(--success); }
.tag-warning { background: var(--warning-soft); color: var(--warning); }
.tag-error { background: var(--error-soft); color: var(--error); }
.tag-neutral { background: var(--surface-3); color: var(--ink-2); }

.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: var(--control-hit-size); padding: 9px 16px; border-radius: var(--r-sm);
  font-weight: 600; font-size: var(--fs-sm);
  transition: background .18s var(--ease-out), border-color .18s, color .18s, transform .12s, box-shadow .18s;
  white-space: nowrap; cursor: pointer; border: 1px solid transparent;
}
.btn:active { transform: translateY(1px); }
.btn-primary { background: var(--brand); color: var(--brand-ink); }
.btn-primary:not(:disabled):hover { filter: brightness(1.08); box-shadow: var(--shadow-sm); }
.btn-ghost-danger { background: var(--surface); color: var(--error); border-color: var(--line-strong); }
.btn-ghost-danger:not(:disabled):hover { border-color: var(--error); background: var(--error-soft); }
.btn-sm { padding: 7px 12px; }
.btn svg { width: 16px; height: 16px; }
.btn:disabled { opacity: .55; cursor: not-allowed; }
.btn-ghost { background: var(--surface); color: var(--ink-2); border-color: var(--line-strong); }
.btn-ghost:not(:disabled):hover { border-color: var(--brand-line); color: var(--ink); background: var(--surface-2); }

.empty { text-align: center; padding: var(--s-7) var(--s-5); color: var(--ink-3); background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); }
.empty svg { width: 44px; height: 44px; margin: 0 auto var(--s-2); opacity: .35; }
.empty b { display: block; color: var(--ink-2); font-size: var(--fs-sm); margin-bottom: 3px; }
.empty p { font-size: var(--fs-xs); }

/* Dialog width maxes out at the viewport (the existing model and submit/cancel stay unchanged). */
:global(.audit-reject-dialog) { max-width: calc(100vw - 32px); }
:global(.audit-reject-dialog .el-dialog__footer .el-button) { min-height: 44px; }

@media (max-width: 780px) {
  .review-card { padding: 14px; }
  .review-card.has-cover { grid-template-columns: minmax(0, 1fr); }
  .review-cover { height: 160px; }
  .review-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .review-actions { justify-content: stretch; }
  .review-actions .btn { flex: 1 1 96px; }
  .page-head-actions { width: 100%; }
  .review-type { flex: 1 0 52px; padding-inline: 9px; }
}
@media (max-width: 340px) {
  .review-fields { grid-template-columns: minmax(0, 1fr); }
}
</style>
