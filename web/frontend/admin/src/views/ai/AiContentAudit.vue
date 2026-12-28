<template>
  <div class="ai-audit">
    <WtPageHeader title="AI 内容审核" subtitle="待复核显示全部待审风险数，日志与统计取各类最近 100 条内容。">
      <el-button :disabled="loading" @click="loadAll"><CampusIcon name="refresh" :size="16" />刷新数据</el-button>
    </WtPageHeader>
    <div class="kpi-grid wt-card">
      <div v-for="[name,value] in metrics" :key="name" class="kpi"><small>{{ name }}</small><strong>{{ value }}</strong></div>
    </div>
    <section class="wt-sheet">
      <nav class="wt-tabs" aria-label="复核类型">
        <button v-for="t in tabs" :key="t.key" type="button" :aria-pressed="tab === t.key" :class="{ active:tab === t.key }" @click="tab = t.key">
          {{ t.label }}
          <small v-if="t.key === 'pending'">{{ pendingCount }}</small>
          <small v-if="t.key === 'log'">{{ blockedCount }}</small>
        </button>
      </nav>
      <!-- 待复核 -->
      <div v-show="tab === 'pending'" v-loading="loading">
        <div class="risk-list">
          <article v-for="row in pendingList" :key="row.type + '-' + row.id" class="risk-card">
            <div class="risk-labels">
              <span class="tag" :class="typeTag(row.type)">{{ typeText(row.type) }}</span>
              <span class="tag" :class="riskClass(row.aiRiskLevel)">{{ riskText(row.aiRiskLevel) }}</span>
              <time>{{ formatTime(row.createTime) }}</time>
            </div>
            <div class="risk-copy">
              <h2>{{ row.title || row.content || row.subject }}</h2>
              <p v-if="row.description || row.intro">{{ row.description || row.intro }}</p>
              <p v-if="row.aiAuditReason" class="risk-reason"><CampusIcon name="shieldAlert" :size="15" /> {{ row.aiAuditReason }}</p>
              <RouterLink class="wt-link" :to="{ path:'/audit/' + row.type, query:{ view:'pending', record:String(row.id) } }">查看完整内容 <CampusIcon name="chev" :size="14" /></RouterLink>
            </div>
            <div class="risk-actions">
              <el-button size="small" :disabled="acting" @click="restore(row)">恢复展示</el-button>
              <el-button size="small" type="danger" plain :disabled="acting" @click="openBlock(row)">维持拦截</el-button>
            </div>
          </article>
        </div>
        <el-pagination v-if="riskPages > 1" v-model:current-page="riskPage" :page-count="riskPages"
          :disabled="loading || acting" layout="prev, pager, next"
          aria-label="待复核列表分页（各模块每页最多 100 条）" @current-change="loadAll" />
        <div v-if="!loading && pendingList.length === 0" class="empty">
          <b>没有待复核内容</b>
          <p>AI 预审提示中高风险的待审内容会出现在这里</p>
        </div>
      </div>

      <!-- 拦截日志 -->
      <div v-show="tab === 'log'" v-loading="loading">
        <RecordTable v-if="blockedList.length" class="admin-list-table" :data="blockedList" :row-key="(r) => r.type + '-' + r.id">
          <el-table-column label="类型" width="100">
            <template #default="{ row }">
              <span class="tag" :class="typeTag(row.type)">{{ typeText(row.type) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="内容" min-width="220">
            <template #default="{ row }">{{ row.title || row.content }}</template>
          </el-table-column>
          <el-table-column label="风险" width="90">
            <template #default="{ row }">
              <span class="tag" :class="riskClass(row.aiRiskLevel)">{{ riskText(row.aiRiskLevel) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="aiAuditReason" label="命中规则" min-width="186" show-overflow-tooltip />
          <el-table-column label="处理状态" width="110">
            <template #default="{ row }">
              <span class="tag" :class="statusClass(row.auditStatus)">{{ statusText(row.auditStatus) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="时间" width="160">
            <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
          </el-table-column>
        </RecordTable>
        <div v-if="!loading && blockedList.length === 0" class="empty">
          <b>暂无拦截记录</b>
          <p>近期的 AI 高风险内容会显示在这里</p>
        </div>
      </div>

      <!-- 规则命中排行 -->
      <div v-show="tab === 'rules'" class="card">
        <div class="card-head">
          <div>
            <div class="card-title">规则命中排行</div>
            <div class="card-sub">按 AI 判断原因聚合的高风险内容分布（当前数据范围）</div>
          </div>
        </div>
        <div v-if="ruleRows.length" class="rule-list">
          <div v-for="r in ruleRows" :key="r.rule" class="rule-row">
            <div class="rule-name">{{ r.rule }}</div>
            <div class="rule-bar"><span :style="{ width: r.pct + '%' }"></span></div>
            <div class="rule-num">{{ r.count }} 条</div>
          </div>
        </div>
        <div v-else class="empty">
          <b>暂无规则数据</b>
          <p>AI 预审命中规则后将在此聚合统计</p>
        </div>
      </div>

    </section>
    <!-- 维持拦截理由弹窗 -->
    <el-dialog v-model="blockVisible" title="维持拦截" class="admin-ai-dialog" width="420px">
      <p class="dialog-tip">确认维持拦截？该内容将保持不可见，作者会收到驳回通知。</p>
      <el-input v-model="blockReason" type="textarea" :rows="3" placeholder="理由（选填，将随消息通知作者）" maxlength="255" />
      <template #footer>
        <el-button @click="blockVisible = false">取消</el-button>
        <el-button type="danger" :loading="acting" @click="confirmBlock">确认拦截</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import WtPageHeader from '../../components/wt/WtPageHeader.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import RecordTable from '../../components/wt/RecordTable.vue'
import { useAdminPendingStore } from '../../store/adminPending'
import { computed, onMounted, ref } from 'vue'
import { auditAll, auditList, auditPass, auditReject } from '../../api/audit'
import { formatTime } from '../../utils/date'

const pending = useAdminPendingStore()

const TYPES = ['activity', 'idle', 'lostfound', 'post', 'partner']
const TYPE_TEXT = { activity: '活动', idle: '闲置', lostfound: '失物', post: '动态', partner: '搭子' }
const TYPE_TAG = { activity: 'tag-brand', idle: 'tag-gold', lostfound: 'tag-info', post: 'tag-accent', partner: 'tag-brand' }

const tab = ref('pending')
const loading = ref(false)
const acting = ref(false)
const pendingList = ref([])
const blockedList = ref([])
const allRows = ref([])
const blockVisible = ref(false)
const blockReason = ref('')
const currentRow = ref(null)
const riskPage = ref(1)
const riskPages = ref(1)

const tabs = [
  { key: 'pending', label: '待复核' },
  { key: 'log', label: '拦截日志' },
  { key: 'rules', label: '规则命中' }
]

const pendingCount = ref(0)
const blockedCount = computed(() => blockedList.value.length)
const passedCount = computed(() => allRows.value.filter((r) => (r.aiRiskLevel ?? 0) === 0 && r.auditStatus === 1).length)
const blockRate = computed(() => {
  const total = blockedCount.value + passedCount.value
  return total === 0 ? 0 : Math.round((blockedCount.value / total) * 100)
})

const metrics = computed(() => [
  ['待人工复核',pendingCount.value], ['AI 预审拦截',blockedCount.value],
  ['自动放行',passedCount.value], ['AI 拦截率',blockRate.value + '%']
])

function typeText(t) { return TYPE_TEXT[t] || t }
function typeTag(t) { return TYPE_TAG[t] || 'tag-neutral' }
function riskText(r) {
  if (r === null || r === undefined) return '未评估'
  return ['低风险', '中风险', '高风险'][r] || '未评估'
}
function riskClass(r) {
  if (r === null || r === undefined) return 'tag-neutral'
  return ['tag-success', 'tag-warning', 'tag-error'][r] || 'tag-neutral'
}
function statusText(s) { return ['待审核', '已通过', '已驳回'][s] || '未知' }
function statusClass(s) { return ['tag-warning', 'tag-success', 'tag-error'][s] || 'tag-neutral' }

const ruleRows = computed(() => {
  const map = new Map()
  for (const r of allRows.value) {
    if ((r.aiRiskLevel ?? 0) < 1 || !r.aiAuditReason) continue
    const key = r.aiAuditReason
    map.set(key, (map.get(key) || 0) + 1)
  }
  const rows = [...map.entries()]
    .map(([rule, count]) => ({ rule, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
  const max = rows[0]?.count || 1
  return rows.map((r) => ({ ...r, pct: Math.round((r.count / max) * 100) }))
})

async function loadAll() {
  loading.value = true
  try {
    const [pends, alls] = await Promise.all([
      Promise.all(TYPES.map((t) => auditList({ type: t, pageNum: riskPage.value, pageSize: 100, riskOnly: true }).catch(() => ({ list: [], total: 0 })))),
      Promise.all(TYPES.map((t) => auditAll({ type: t, pageNum: 1, pageSize: 100 }).catch(() => ({ list: [], total: 0 }))))
    ])
    const pending = pends.flatMap((res, i) => (res.list || []).map((r) => ({ ...r, type: TYPES[i] })))
    const all = alls.flatMap((res, i) => (res.list || []).map((r) => ({ ...r, type: TYPES[i] })))
    pendingCount.value = pends.reduce((total, res) => total + Number(res.total), 0)
    riskPages.value = Math.max(1, ...pends.map(res => Math.ceil(res.total / 100)))
    pendingList.value = pending
    allRows.value = all
    blockedList.value = all.filter((r) => (r.aiRiskLevel ?? 0) >= 2).sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''))
  } finally {
    loading.value = false
  }
}

async function restore(row) {
  try {
    await ElMessageBox.confirm('确认恢复展示该内容？作者将收到通过通知。', '恢复展示', { type: 'warning' })
  } catch {
    return
  }
  acting.value = true
  try {
    await auditPass(row.type, row.id, row.auditStatus === 0)
    pending.refresh({ afterMutation: true })
    ElMessage.success('已恢复展示')
    loadAll()
  } finally {
    acting.value = false
  }
}

function openBlock(row) {
  currentRow.value = row
  blockReason.value = ''
  blockVisible.value = true
}

async function confirmBlock() {
  acting.value = true
  try {
    await auditReject(currentRow.value.type, currentRow.value.id, blockReason.value.trim() || 'AI 预审判定为高风险内容，维持拦截', currentRow.value.auditStatus === 0)
    pending.refresh({ afterMutation: true })
    ElMessage.success('已维持拦截')
    blockVisible.value = false
    loadAll()
  } finally {
    acting.value = false
  }
}

onMounted(loadAll)
</script>

<style scoped>
.ai-audit { min-width: 0; }
.kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); padding:19px 0; margin-bottom:var(--gap); }
.kpi { padding:0 23px; }
.kpi + .kpi { border-left:1px solid var(--line); }
.kpi small,time { font-size:13px; color:var(--ink-3); }
.kpi strong { display:block; font-size:26px; font-weight:670; letter-spacing:-.5px; margin-top:4px; }
.kpi:first-child strong { color:var(--brand); }
.card { padding:var(--s-5); }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: var(--s-3); margin-bottom: var(--s-4); }
.card-title { font-family: var(--font-display); font-weight: 650; font-size: var(--fs-h3); }
.card-sub { font-size: var(--fs-sm); color: var(--ink-3); margin-top: 4px; }
.risk-list { min-width:0; }
.risk-card { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:9px 20px; padding:21px 24px; }
.risk-card + .risk-card { border-top:1px solid var(--line); }
.risk-card .risk-reason { color:var(--warning); }
.risk-card .wt-link { margin-top:7px; }
.risk-labels, .risk-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }
.risk-labels { grid-column: 1 / -1; }
.risk-copy { min-width: 0; overflow-wrap: anywhere; }
.risk-copy h2 { font-size: var(--fs-body); font-weight: 650; line-height: 1.55; }
.risk-copy p { margin-top: 8px; color: var(--ink-3); font-size: var(--fs-sm); line-height: 1.65; }
.risk-actions :deep(.el-button) { min-height: var(--control-hit-size); margin-left: 0; }
.tag { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: var(--r-pill); font-size: var(--fs-xs); font-weight: 600; white-space: nowrap; }
.tag::before { content:""; width:5px; height:5px; border-radius:50%; background:currentColor; flex:none; }
.tag-brand { background: var(--brand-soft); color: var(--brand-strong); }
.tag-accent { background: var(--accent-soft); color: var(--on-accent-soft); }
.tag-info { background: var(--info-soft); color: var(--info-strong); }
.tag-gold { background: var(--gold-soft); color: var(--gold-strong); }
.tag-success { background: var(--success-soft); color: var(--success); }
.tag-warning { background: var(--warning-soft); color: var(--gold-strong); }
.tag-error { background: var(--error-soft); color: var(--error); }
.tag-neutral { background: var(--surface-3); color: var(--ink-2); }
.rule-list { display:flex; flex-direction:column; gap:var(--s-3); }
.rule-row { display:grid; grid-template-columns:minmax(120px, 2fr) minmax(80px, 3fr) auto; gap:var(--s-3); align-items:center; }
.rule-name { font-size:var(--fs-sm); color:var(--ink-2); overflow-wrap:anywhere; }
.rule-bar { min-width:0; height:10px; border-radius:var(--r-pill); background:var(--surface-3); overflow:hidden; }
.rule-bar span { display:block; height:100%; border-radius:var(--r-pill); background:var(--brand-gradient); }
.rule-num { text-align:right; font-size:var(--fs-xs); font-family:var(--font-mono); color:var(--ink-2); }
.empty { text-align:center; padding:var(--s-7) var(--s-5); color:var(--ink-3); }
.empty b { display:block; color:var(--ink-2); font-size:var(--fs-body); margin-bottom:3px; }
.empty p { font-size:var(--fs-sm); }
.dialog-tip { color:var(--ink-2); font-size:var(--fs-sm); line-height:1.65; padding:12px; border-radius:var(--r-sm); background:var(--error-soft); margin-bottom:var(--s-3); }
@media(max-width:780px) {
 .kpi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); row-gap:14px; }
 .kpi { padding:0 15px; }
 .kpi strong { font-size:22px; }
 .risk-card { padding:14px; grid-template-columns:minmax(0,1fr); }
 .risk-actions { padding-top:10px; border-top:1px solid var(--line); }
 .risk-actions :deep(.el-button) { flex:1; }
 .tab { padding-inline:10px; font-size:var(--fs-xs); }
 .rule-row { grid-template-columns:minmax(0,1fr) auto; gap:6px 8px; }
 .rule-bar { grid-column:1 / -1; grid-row:2; }
 .rule-num { grid-column:2; grid-row:1; }
 .card { padding:14px; }
}
</style>

<style src="./adminAiDialog.css"></style>
