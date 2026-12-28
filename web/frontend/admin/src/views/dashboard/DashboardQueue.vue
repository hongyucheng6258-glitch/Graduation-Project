<script setup>
import { computed, ref, watch } from 'vue'
import { useAdminStore } from '../../store/admin'
import { useAdminPendingStore } from '../../store/adminPending'
import { auditCount, auditTypes, pendingQueues } from '../../layout/adminNavigation.mjs'
import { adminRoutes } from '../../router'
import { auditList, auditPicture } from '../../api/audit'
import { firstValidImage, pictureId } from '../../utils/image'
import { formatTime } from '../../utils/date'
import { reportList } from '../../api/report'
import request from '../../api/request'
import CampusIcon from '../../components/wt/CampusIcon.vue'

const props = defineProps({ version: Number })
const emit = defineEmits(['failed'])
const pending = useAdminPendingStore()
const admin = useAdminStore()
const queues = pendingQueues(adminRoutes)
const canRecover = computed(() => admin.can('user:password:reset'))
const categories = { activity:'校园活动', idle:'闲置互换', lostfound:'失物招领', partner:'找搭子', post:'校园动态' }
const icons = { activity:'calendar', idle:'box', lostfound:'key', partner:'users', post:'chat', report:'flag', recovery:'lock' }
const items = ref([])
const recovery = ref([])
const riskPreview = ref(null)
const riskLoading = ref(false)
const recoveryLoading = ref(false)
const riskFailed = ref(false)
const loading = ref(false)
const errors = ref([])
const active = ref('all')
const emptyText = { report:'暂无待处理举报', ai:'暂无风险复核记录', recovery:'当前页暂无待审核申请' }
const page = ref(1)
const reverse = ref(false)
const tabs = computed(() => [
  ['all','全部'], ['audit','内容审核',auditCount(pending.counts)], ['report','举报处理',pending.counts?.report],
  ['ai','AI 复核',pending.counts?.ai], ...(canRecover.value ? [['recovery','密码找回']] : [])
])
const filtered = computed(() => {
  const rows = active.value === 'ai'
    ? [...(riskPreview.value || [])]
    : [...items.value, ...recovery.value].filter(r => active.value === 'all' || r.group === active.value)
  return rows.sort((a, b) => (reverse.value ? 1 : -1) * a.time.localeCompare(b.time))
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / 6)))
const visible = computed(() => filtered.value.slice((page.value - 1) * 6, page.value * 6))
const links = computed(() => queues.filter(q => active.value === 'all' ||
  (active.value === 'audit' ? auditTypes.includes(q.key) : q.key === active.value)))
const photos = ref({})
watch(visible, rows => {
  for (const row of rows) {
    const id = pictureId(row.photo)
    if (!id || id in photos.value) continue
    photos.value[id] = ''
    const cache = photos.value
    auditPicture(id).then(src => { cache[id] = src }).catch(() => {})
  }
})
function imageFor(r) { return photos.value[pictureId(r.photo)] ?? r.photo }
function select(key) { active.value = key; page.value = 1 }

async function preview(type, riskOnly = false) {
  const report = type === 'report'
  const params = { pageNum:1, pageSize:6 }
  const res = report ? await reportList({ ...params, status:0 })
    : await auditList({ ...params, type, ...(riskOnly ? { riskOnly:true } : {}) })
  return (Array.isArray(res) ? res : res.list || []).map(r => ({
    type, id:r.id, group:report ? 'report' : 'audit', risky:r.aiRiskLevel >= 1,
    title:report ? r.targetTitle || r.reason || '举报工单 #' + r.id : r.title || r.subject || r.content || categories[type] + ' #' + r.id,
    category:report ? '举报处理' : categories[type], person:report ? r.reporterName : r.authorName || r.publisherNickname || r.nickname,
    time:formatTime(r.createTime) || '', photo:report ? '' : firstValidImage(r),
    to:{ path:report ? '/report' : '/audit/' + type, query:{ record:String(r.id), view:'pending' } }
  }))
}

watch(() => props.version, async (version, _, onCleanup) => {
  if (!version) return
  let stale = false
  onCleanup(() => { stale = true })
  page.value = 1
  errors.value = []
  riskPreview.value = null
  riskFailed.value = false
  photos.value = {}
  loading.value = true
  const sources = [...auditTypes, 'report']
  const result = await Promise.allSettled(sources.map(type => preview(type)))
  if (stale) return
  items.value = result.flatMap((res,i) => {
    if (res.status === 'fulfilled') return res.value
    errors.value.push(categories[sources[i]] || '举报')
    return []
  })
  if (errors.value.length) emit('failed')
  loading.value = false
}, { immediate:true })

// A risk can occur beyond the first page of a category. Use the same server
// filter as the full AI review page, only when this tab is opened.
watch([active, () => props.version], async ([tab], _, onCleanup) => {
  if (tab !== 'ai' || riskPreview.value) return
  let stale = false
  onCleanup(() => { stale = true; riskLoading.value = false })
  riskLoading.value = true
  riskFailed.value = false
  const responses = await Promise.allSettled(auditTypes.map(type => preview(type, true)))
  if (stale) return
  riskFailed.value = responses.some(res => res.status === 'rejected')
  riskPreview.value = responses.flatMap(res => res.status === 'fulfilled' ? res.value : [])
  riskLoading.value = false
})

watch([canRecover, () => props.version], async ([allowed], _, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true; recoveryLoading.value = false })
  recovery.value = []
  if (!allowed || !props.version) return
  recoveryLoading.value = true
  try {
    const rows = await request.get('/password-recovery')
    if (stale) return
    recovery.value = rows.filter(r => r.status === 'PENDING').slice(0,6).map(r => ({
      type:'recovery', group:'recovery', category:'密码找回', id:r.id, title:r.name + '的密码找回申请',
      time:formatTime(r.createdAt) || '', to:{ name:'PasswordRecovery', query:{ record:String(r.id) } }
    }))
  } catch {
    if (!stale) { errors.value.push('密码找回'); emit('failed') }
  } finally {
    if (!stale) recoveryLoading.value = false
  }
}, { immediate:true })
</script>

<template>
  <section class="wt-card jobs" aria-label="待办事项">
    <header>
      <h2>待办事项 <span v-if="!loading && !riskLoading">预览 {{ filtered.length }} 条</span></h2>
      <button @click="reverse = !reverse; page = 1"><CampusIcon name="unfold" :size="15" />{{ reverse ? '时间升序' : '时间降序' }}</button>
    </header>
    <nav class="wt-tabs" aria-label="待办分类">
      <button v-for="[key,label,count] in tabs" :key="key" :class="{ active:active === key }"
        :aria-pressed="active === key" @click="select(key)">{{ label }}<small v-if="count != null && pending.counts">{{ count }}</small></button>
    </nav>
    <p v-if="errors.length" role="alert">{{ errors.join('、') }}读取失败，请重试。</p>
    <p v-if="riskFailed && active === 'ai'" role="alert">部分风险记录读取失败，请刷新数据。</p>
    <p v-if="loading || riskLoading || (recoveryLoading && (active === 'recovery' || !filtered.length))" role="status">正在读取待审核内容…</p>
    <template v-else>
      <RouterLink v-for="row in visible" :key="row.type + row.id" :to="row.to" class="job" :class="row.group">
        <span class="thumb"><img v-if="imageFor(row)" :src="imageFor(row)" @error="row.photo = ''" alt=""><CampusIcon v-else :name="icons[row.type]" :size="22" /></span>
        <span class="copy"><b>{{ row.title }}</b>
          <small><strong>{{ row.category }}</strong> · {{ row.risky ? '风险提示' : row.person || '#' + row.id }} · {{ row.time.slice(5,16) }}</small>
        </span>
        <span class="open">{{ row.group === 'report' ? '处理' : '审核' }}<CampusIcon name="chev" :size="15" /></span>
      </RouterLink>
      <p v-if="!filtered.length && !errors.length && !(riskFailed && active === 'ai')" role="status">
        {{ emptyText[active] || '暂无待审核内容' }}
      </p>
    </template>
    <footer>
      <span>队列预览 · 每类最多 6 条</span>
      <div v-if="pages > 1"><button :disabled="page <= 1" aria-label="上一页" @click="page--"><CampusIcon name="left" :size="16" /></button>
        {{ page }} / {{ pages }}<button :disabled="page >= pages" aria-label="下一页" @click="page++"><CampusIcon name="chev" :size="16" /></button></div>
    </footer>
    <nav class="queues" aria-label="进入完整队列">
      <RouterLink v-for="q in links" :key="q.key" :to="q.to">{{ q.label }} {{ pending.counts?.[q.key] ?? '—' }}</RouterLink>
      <RouterLink v-if="canRecover && ['all','recovery'].includes(active)" to="/password-recovery">密码找回</RouterLink>
    </nav>
  </section>
</template>

<style scoped>
.jobs { overflow:hidden; }
header,footer,footer div,.job,.open,button { display:flex; align-items:center; }
header,footer { padding:20px var(--in) 5px; justify-content:space-between; }
h2 { font-size:18px; font-weight:650; }
h2 span { font-size:13px; vertical-align:2px; margin-left:4px; color:var(--brand); background:var(--brand-soft); padding:3px 8px; border-radius:7px; }
button { background:none; border:0; cursor:pointer; color:var(--ink-3); gap:6px; font-size:13px; }
button:hover { color:var(--brand); }
.wt-tabs { padding-inline:var(--in); gap:clamp(14px,1.5vw,28px); }
.wt-tabs button { gap:5px; min-height:46px; font-size:14px; }
.wt-tabs small { padding:0; background:none; color:var(--ink-3); }
.job { min-height:76px; padding:10px var(--in); gap:14px; }
.job + .job { border-top:1px solid var(--line); }
.job:hover { background:var(--surface-2); }
.thumb { display:grid; place-items:center; width:58px; height:45px; flex:none; border-radius:9px; overflow:hidden; background:var(--brand-soft); color:var(--brand); }
.thumb img { width:100%; height:45px; object-fit:cover; }
.copy { flex:1; min-width:0; }
.copy b,.copy small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.copy b { font-size:15px; font-weight:590; }
.copy small { margin-top:3px; color:var(--ink-3); font-size:12px; }
.copy strong { font-weight:540; color:var(--brand); }
.report :is(strong,.thumb) { color:var(--error); }
.report .thumb { background:var(--error-soft); }
.recovery :is(strong,.thumb) { color:var(--info); }
.recovery .thumb { background:var(--info-soft); }
.open { font-size:13px; font-weight:550; color:var(--brand); gap:4px; }
footer { border-top:1px solid var(--line); font-size:12px; color:var(--ink-3); padding-block:13px; }
footer div { gap:10px; }
footer button { width:30px; height:30px; justify-content:center; border:1px solid var(--line); border-radius:8px; }
footer button:disabled { opacity:.4; cursor:default; }
.queues { display:flex; padding:0 var(--in) 16px; gap:6px 15px; flex-wrap:wrap; font-size:12px; color:var(--ink-3); }
.queues a:hover { color:var(--brand); text-decoration:underline; }
p { padding:40px 12px; text-align:center; color:var(--ink-3); }
p[role=alert] { color:var(--error); padding:12px; }
@media(max-width:1140px) {
  .wt-tabs small { display:none; }
  .wt-tabs { gap:16px; justify-content:space-between; }
  .wt-tabs button { font-size:13px; }
}
@media(max-width:680px) {
  h2 span { font-size:11px; padding:3px 6px; }
  .job { min-height:71px; gap:10px; }
  .thumb { width:45px; height:42px; }
  .copy b { font-size:14px; }
  .copy small { font-size:11px; }
  .open { font-size:12px; gap:0; }
  .wt-tabs { gap:10px; }
}
</style>
