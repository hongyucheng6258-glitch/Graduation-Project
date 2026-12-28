<template>
  <div>
    <WtPageHeader :title="focusedId ? '审核详情' : '内容审核'">
      <RouterLink v-if="focusedId" class="wt-link" :to="{ path: '/audit/' + props.type, query:returnQuery }">
        <CampusIcon name="left" :size="16" /> 返回{{ returnQuery.view === 'pending' ? '待审列表' : '审核列表' }}
      </RouterLink>
      <el-button v-else-if="viewMode === 'pending'" type="primary" :disabled="loading || !list.length" @click="openReview(list[0], true)">
        <CampusIcon name="play" :size="15" /> 连续审核
      </el-button>
    </WtPageHeader>
    <section class="wt-card audit-sheet">
      <nav class="wt-tabs" aria-label="审核分类">
        <RouterLink v-for="(category,key) in CFG" :key="key" class="review-type"
          :class="{ active: props.type === key }" :to="{ path: '/audit/' + key, query:{ view:viewMode } }">
          {{ category.label }} <small v-if="pending.counts">{{ pending.counts[key] ?? 0 }}</small>
        </RouterLink>
      </nav>
      <div class="audit-actions">
        <div v-if="!focusedId" class="view-tabs" role="tablist" aria-label="审核范围">
          <button v-for="view in ['pending','all']" :key="view" type="button" role="tab"
            :aria-selected="viewMode === view" @click="switchView(view)">{{ view === 'pending' ? '待人工审核' : '全部内容' }}</button>
        </div>
        <el-checkbox v-if="!focusedId && viewMode === 'pending'" v-model="riskOnly" @change="resetAndLoad()">仅看有风险提示</el-checkbox>
        <form v-if="!focusedId && viewMode === 'all'" @submit.prevent="resetAndLoad()">
          <el-input v-model="keyword" placeholder="搜索内容" aria-label="搜索内容" clearable maxlength="80" @clear="resetAndLoad()" />
          <el-button native-type="submit">查询</el-button>
        </form>
        <el-button :disabled="loading" @click="load"><CampusIcon name="refresh" :size="15"/>刷新</el-button>
      </div>
      <el-alert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon />
      <div class="review-list" v-loading="loading">
        <div v-if="list.length" class="review-head"><span>内容</span><span>提交时间</span><span>风险提示</span><span>状态</span><span>操作</span></div>
        <article v-for="row in list" :key="row.id" class="review-card">
          <button class="review-main" @click="openReview(row)">
            <img v-if="firstValidImage(row) && !imageErrors[row.id]" :src="firstValidImage(row)" alt="" @error="imageErrors[row.id]=true">
            <span v-else class="fallback"><CampusIcon :name="cfg.icon" :size="22" /></span>
            <span><b>{{ displayTitle(row) }}</b><small>{{ cfg.label }} · #{{ row.id }} · {{ sourceText[row.auditSource] || '人工' }}</small></span>
          </button>
          <time>{{ formatTime(row.createTime) }}</time>
          <span class="tag" :class="riskClass(row.aiRiskLevel)">{{ riskText(row.aiRiskLevel) }}</span>
          <span class="tag" :class="statusClass(row.auditStatus)">{{ statusText(row.auditStatus) }}</span>
          <div class="operations">
            <button class="wt-link" @click="openReview(row)">详情</button>
            <button v-if="row.auditStatus !== 1" class="wt-link" :disabled="acting || row.loadingPictures" @click="pass(row)">通过</button>
            <button v-if="row.auditStatus !== 2" class="wt-link reject" :disabled="acting" @click="openReject(row)">驳回</button>
          </div>
        </article>
        <div v-if="!loading && !loadError && !list.length" class="empty"><CampusIcon name="checkCircle" :size="30" /><p>暂无内容</p></div>
      </div>
      <el-pagination v-if="total > pageSize" :current-page="pageNum" :total="total" :page-size="pageSize"
        class="admin-list-pagination" layout="total, prev, pager, next" :pager-count="5" small @current-change="changePage" />
    </section>
    <el-drawer v-model="drawerOpen" title="审核详情" :size="'min(535px,100vw)'" destroy-on-close
      :close-on-click-modal="!acting" :close-on-press-escape="!acting" :show-close="!acting">
      <article v-if="detail" :key="detail.id" ref="detailPanel" class="audit-detail">
        <div class="meta"><span class="tag tag-success">{{ cfg.label }}</span> #{{ detail.id }}
          <span class="tag" :class="statusClass(detail.auditStatus)">{{ statusText(detail.auditStatus) }}</span>
        </div>
        <h2>{{ displayTitle(detail) }}</h2>
        <div class="meta">{{ formatTime(detail.createTime) }} · {{ sourceText[detail.auditSource] || '人工' }}审核</div>
        <div v-if="normalizeImages(detail).length" class="review-photos">
          <el-image v-for="(src,i) in normalizeImages(detail)" :key="src" :src="src" fit="contain" preview-teleported
            :preview-src-list="normalizeImages(detail)" :initial-index="i" @error="detail.previewError = true" />
        </div>
          <div v-if="props.type === 'activity'" class="review-fields">
            <span v-if="detail.category" class="review-field"><span class="field-label">分类</span> <span>{{ detail.category }}</span></span>
            <span v-if="detail.location" class="review-field"><span class="field-label">地点</span> <span>{{ detail.location }}</span></span>
            <span v-if="detail.startTime" class="review-field"><span class="field-label">开始</span> <span>{{ formatTime(detail.startTime) }}</span></span>
            <span v-if="detail.endTime" class="review-field"><span class="field-label">结束</span> <span>{{ formatTime(detail.endTime) }}</span></span>
            <span v-if="detail.signupDeadline" class="review-field"><span class="field-label">报名截止</span> <span>{{ formatTime(detail.signupDeadline) }}</span></span>
            <span v-if="detail.maxMembers != null" class="review-field"><span class="field-label">人数上限</span> <span>{{ detail.maxMembers || '不限' }}</span></span>
          </div>
          <p v-if="detail.loadingPictures" role="status">正在读取审核图片…</p>
          <p v-if="detail.previewError" role="alert">部分图片加载失败，请刷新后再审核。</p>
          <p v-if="displayDesc(detail)" class="review-desc">{{ displayDesc(detail) }}</p>

        <aside :class="{ caution:detail.aiRiskLevel > 0 }">
          <b><CampusIcon name="shield" :size="16" /> 预审提示 · {{ riskText(detail.aiRiskLevel) }}</b>
          <p v-if="detail.aiAuditReason">{{ detail.aiAuditReason }}</p>
        </aside>
      </article>
      <template v-if="detail" #footer>
        <el-checkbox v-if="!focusedId && viewMode === 'pending'" v-model="continuous">自动下一条</el-checkbox>
        <el-button v-if="detail.auditStatus !== 2" plain type="danger" :disabled="acting" @click="openReject(detail)">驳回</el-button>
        <el-button v-if="detail.auditStatus !== 1" type="primary" :disabled="acting || detail.loadingPictures" @click="pass(detail)">通过</el-button>
      </template>
    </el-drawer>
    <!-- 驳回理由弹窗 -->
    <el-dialog append-to-body v-model="rejectVisible" title="驳回原因" width="420px" class="audit-reject-dialog">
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
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import { useAdminPendingStore } from '../../store/adminPending'
import { listPage } from '../../layout/adminNavigation.mjs'
import { computed, nextTick, ref, watch } from 'vue'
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
  activity: { label: '校园活动', icon: 'calendar' },
  idle: { label: '闲置互换', icon: 'box' },
  lostfound: { label: '失物招领', icon: 'key' },
  post: { label: '校园动态', icon: 'chat' },
  partner: { label: '找搭子', icon: 'users' }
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
const riskOnly = ref(false)
const keyword = ref('')
const drawerOpen = ref(false)
const continuous = ref(false)
const detail = ref(null)
const detailPanel = ref(null)

function openReview(row, auto = false) {
  detail.value = row
  continuous.value = auto
  drawerOpen.value = true
}

async function refreshAfterDecision(row) {
  const fromDrawer = drawerOpen.value && detail.value === row
  const advance = fromDrawer && continuous.value && !focusedId.value && viewMode.value === 'pending'
  const index = list.value.indexOf(row)
  const next = list.value[index + 1]?.id
  if (fromDrawer && !advance) drawerOpen.value = false
  if (viewMode.value === 'pending' && pageNum.value > 1 && list.value.length === 1) pageNum.value--
  const version = requestVersion + 1
  await load()
  if (version !== requestVersion || !advance || !drawerOpen.value) return
  const remaining = list.value.filter(r => r.id !== row.id && r.auditStatus === 0)
  const candidate = remaining.find(r => r.id === next) || remaining[index] || remaining[0]
  if (!candidate) {
    drawerOpen.value = false
    return
  }
  openReview(candidate, true)
  await nextTick()
  detailPanel.value?.closest('.el-drawer__body')?.scrollTo({ top: 0 })
}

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
  const query = { ...route.query, view, page: undefined, review: undefined }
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
      : await (recordId ? auditAll : requestFn)({ type: props.type, record: recordId, pageNum: pageNum.value, pageSize,
        ...(!recordId && viewMode.value === 'pending' && riskOnly.value ? { riskOnly:true } : {}),
        ...(!recordId && viewMode.value === 'all' && keyword.value.trim() ? { keyword:keyword.value.trim() } : {})
      })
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
  if (acting.value) return
  const version = requestVersion
  acting.value = true
  try {
    await auditPass(props.type, row.id, row.auditStatus === 0)
    pending.refresh({ afterMutation: true })
    ElMessage.success('已通过，作者将收到通知')
    if (version === requestVersion) await refreshAfterDecision(row)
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
  if (!currentRow.value || acting.value) return
  const row = currentRow.value
  const version = requestVersion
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
    if (version === requestVersion) await refreshAfterDecision(row)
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

function resetAndLoad(page = 1, openFirst = false) {
  const hadContent = list.value.length > 0
  list.value = []
  total.value = 0
  pageNum.value = page
  imageErrors.value = {}
  // 首次进入不滚动，切换分类/视图后回到列表顶部，避免停在上一屏的位置
  const version = requestVersion + 1
  load().then(() => {
    if (version !== requestVersion) return
    if (hadContent) scrollToListTop()
    if (list.value.length && openFirst) openReview(list.value[0], !focusedId.value)
  })
}
watch([() => props.type, () => route.query.view, focusedId, () => route.query.page, () => route.query.review], ([, view]) => {
  rejectVisible.value = false
  currentRow.value = null
  drawerOpen.value = false
  keyword.value = ''
  riskOnly.value = false
  rejectReason.value = ''
  viewMode.value = view === 'all' ? 'all' : 'pending'
  const openFirst = !!focusedId.value || (viewMode.value === 'pending' && route.query.review === 'next')
  resetAndLoad(focusedId.value ? 1 : listPage(route.query.page), openFirst)
}, { immediate: true })
</script>

<style scoped>
.audit-sheet { overflow:hidden; }
.audit-actions,.audit-actions form,.view-tabs,.operations,.review-main,.meta { display:flex; align-items:center; gap:12px; }
.audit-actions { padding:17px 22px; gap:18px; flex-wrap:wrap; }
.audit-actions form { gap:8px; max-width:100%; }
.audit-actions > .el-button { margin-left:auto; }
.view-tabs { padding:4px; gap:2px; background:var(--surface-2); border-radius:10px; }
.view-tabs button,.review-main { background:transparent; border:0; cursor:pointer; font:inherit; color:inherit; text-align:left; }
.view-tabs button { padding:5px 13px; border-radius:8px; color:var(--ink-3); font-size:13px; }
.view-tabs [aria-selected=true] { background:var(--surface); color:var(--brand); font-weight:620; box-shadow:0 1px 4px #143b2321; }
.review-list { min-height:115px; }
.review-head,.review-card { display:grid; grid-template-columns:minmax(0,1fr) 171px 95px 95px 130px; align-items:center; gap:14px; padding:14px 22px; font-size:13px; color:var(--ink-3); }
.review-head { background:var(--surface-2); padding-block:10px; font-weight:550; }
.review-card + .review-card { border-top:1px solid var(--line); }
.review-card:hover { background:color-mix(in srgb,var(--brand-soft) 23%,var(--surface)); }
.review-main { min-width:0; }
.review-main img,.fallback { width:62px; height:48px; border-radius:8px; flex:none; object-fit:cover; }
.fallback { display:grid; place-items:center; color:var(--brand); background:var(--brand-soft); }
.review-main span { min-width:0; }
.review-main b,.review-main small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.review-main b { color:var(--ink); font-size:14px; font-weight:600; }
.review-main:hover b { color:var(--brand); }
.review-main small { margin-top:4px; font-size:12px; }
.review-head :last-child,.operations { text-align:right; justify-content:flex-end; }
.wt-link { min-height:32px; }
.reject { color:var(--error); }
.wt-link:disabled { opacity:.55; cursor:default; }
.tag { display:inline-flex; justify-self:start; white-space:nowrap; padding:3px 9px; font-size:12px; font-weight:560; border-radius:6px; background:var(--surface-2); }
.tag-success { background:var(--brand-soft); color:var(--brand); }
.tag-error { background:var(--error-soft); color:var(--error); }
.tag-warning { background:var(--warning-soft); color:var(--warning); }
.empty { padding:48px 0; text-align:center; color:var(--ink-3); }
.meta { color:var(--ink-3); font-size:13px; }
.meta .tag:last-child { margin-left:auto; }
.audit-detail { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; overflow-wrap:anywhere; }
.audit-detail h2 { font-size:22px; line-height:1.45; }
.review-photos { display:flex; gap:8px; flex-wrap:wrap; }
.review-photos .el-image { border-radius:11px; background:var(--surface-2); width:75px; height:64px; }
.review-photos .el-image:first-child { width:100%; height:clamp(160px,28vh,300px); }
.review-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:8px 16px; font-size:13px; }
.field-label { color:var(--ink-3); margin-right:5px; }
.review-desc { line-height:1.9; white-space:pre-wrap; color:var(--ink-2); font-size:15px; }
aside { border-radius:12px; padding:15px; color:var(--brand); background:var(--brand-soft); }
aside.caution { color:var(--warning); background:var(--warning-soft); }
aside p { margin-top:5px; }
@media(max-width:1150px) {
  .review-head,.review-card { grid-template-columns:minmax(0,1fr) 145px 70px 70px 120px; gap:9px; padding-inline:16px; }
}
@media(max-width:820px) {
  .audit-actions { padding:14px; gap:9px; }
  .audit-actions form { order:3; width:100%; }
  .review-head { display:none; }
  .review-card { grid-template-columns:auto auto 1fr; padding:13px 15px; border-top:1px solid var(--line); }
  .review-main { grid-column:1/-1; }
  .review-card time { grid-column:1/-1; font-size:12px; }
  .tag { padding-inline:6px; }
  .operations { gap:10px; }
}
</style>
