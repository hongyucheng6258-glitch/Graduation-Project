<template>
  <section aria-label="校园日程" class="campus-schedule" :class="{ preview }" v-loading="loading">
    <header v-if="preview" class="schedule-head">
      <h2>{{ selectedDay.label }}</h2>
      <button type="button" class="text-btn" @click="selected = week[0].date">回到今天</button>
    </header>
    <header v-else class="schedule-head">
      <h2>未来七天</h2>
      <RouterLink :to="{ name: 'WrongBook' }" class="review-link">
        <CampusIcon name="book" :size="16" />
        {{ reviewCount == null ? '查看错题复习' : `今日待复习 ${reviewCount} 题` }}
      </RouterLink>
    </header>
    <div v-if="failed" class="load-error">
      <p>暂时无法加载日程。</p>
      <el-button size="small" @click="loadSchedule">重试</el-button>
    </div>
    <template v-else-if="schedule">
      <div class="plan-tools">
        <RouterLink v-if="preview" to="/activity/my-signup?tab=schedule" class="text-btn">查看简报与课表</RouterLink>
        <button type="button" class="text-btn" @click="editor.open()">＋ 添加日程 / 导入课表</button>
        <button v-if="!preview" type="button" class="text-btn" @click="openPlans(1)">管理全部课表与个人安排</button>
        <PlanEditor ref="editor" @saved="loadSchedule" />
      </div>
      <el-dialog v-model="managing" title="全部课表与个人安排" append-to-body width="min(540px,94vw)">
        <div class="private-plans" v-loading="reading">
          <p v-if="!privatePlans.length && !reading">本页没有未结束的个人安排。</p>
          <div v-for="item in privatePlans.slice(0,50)" :key="item.id">
            <span><b>{{ planLabels[item.kind] }} · {{ item.title }}</b>
              <small>{{ timeRange(item) }} {{ item.location }}</small></span>
            <button type="button" class="text-btn" :disabled="loading || reading" @click="change(item,'cancel')">移除</button>
          </div>
        </div>
        <div v-if="page>1 || privatePlans.length>50" class="plan-tools">
          <button type="button" class="text-btn" :disabled="page===1 || reading" @click="openPlans(page-1)">上一页</button>
          第 {{ page }} 页
          <button type="button" class="text-btn" :disabled="privatePlans.length<=50 || reading" @click="openPlans(page+1)">下一页</button>
        </div>
      </el-dialog>
      <Briefing v-if="!preview" :week="schedule" />
      <div class="week" role="group" aria-label="日程日期">
        <button v-for="d in week" :key="d.date" type="button" :aria-pressed="d.date === selected"
          :aria-label="d.label + '，' + d.items.length + ' 项安排'" @click="selected = !preview && d.date === selected ? '' : d.date">
          <span>{{ d.weekday }}</span><b>{{ d.number }}</b><i :class="{ marked: d.items.length }" />
        </button>
        <button v-if="!preview" type="button" :aria-pressed="!selected" @click="selected = ''">整周</button>
      </div>
      <p v-if="!preview" class="record-meta">{{ schedule.from }} 至 {{ schedule.through }}（北京时间）</p>
      <div aria-live="polite">
        <section v-for="d in visibleDays" :key="d.date">
          <h3 v-if="!preview" class="schedule-day">{{ d.label }}</h3>
          <article v-for="entry in d.items" :key="entry.key || entry.activityId" class="ticket" :class="{ approved: entry.signupStatus === 1 }">
            <div class="stub" aria-hidden="true">
              <CampusIcon name="calendar" :size="28" />
              <b>{{ entry.startTime && entry.startTime.slice(0,10) < d.date ? '进行中' : entry.startTime?.slice(11, 16) || '待定' }}</b>
            </div>
            <div class="ticket-info">
              <RouterLink v-if="!entry.kind || ['offer','handoff'].includes(entry.kind)" :to="taskTarget(entry)">{{ entry.title }}</RouterLink>
              <strong v-else>{{ entry.title }}</strong>
              <span v-if="entry.conflict" class="conflict">与已有日程重叠</span>
              <span>{{ timeRange(entry) }}</span>
              <span>{{ entry.location || '地点待定' }} <PlaceLink :location="entry.location" /></span>
              <div v-if="entry.kind && !['offer','handoff'].includes(entry.kind)" class="plan-tools">
                <button v-if="entry.state==='invite'" type="button" class="text-btn" @click="change(entry,'accept')">接受邀请</button>
                <template v-if="entry.kind==='study' && entry.state==='confirmed'">
                  <button v-if="!entry.checked" type="button" class="text-btn" @click="change(entry,'check')">自习打卡</button>
                  <small>{{ entry.partnerChecked ? '对方已打卡' : '对方未打卡' }}</small>
                </template>
                <button type="button" class="text-btn" @click="change(entry,'cancel')">{{ entry.state==='invite' ? '拒绝' : '移除' }}</button>
              </div>
            </div>
            <div class="ticket-state"><em>{{ entry.label || (entry.signupStatus === 1 ? '已通过' : '待审批') }}</em></div>
          </article>
        </section>
        <EmptyBox v-if="!visibleDays.length" :description="selected ? '当天暂无安排' : '这七天暂无安排'">
          <RouterLink v-if="!preview" to="/activity" class="btn primary">浏览校园活动</RouterLink>
        </EmptyBox>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import EmptyBox from '../../../components/EmptyBox.vue'
import CampusIcon from '../../../components/wt/CampusIcon.vue'
import { calendarDays } from '../../../utils/calendarDays.mjs'
import { loadWeek, changePlan, listPlans } from '../../../api/agenda'
import { taskTarget, planLabels } from '../../../utils/agenda.mjs'
import PlanEditor from '../../../components/PlanEditor.vue'
import PlaceLink from '../../../components/PlaceLink.vue'
import Briefing from '../../../components/Briefing.vue'
import { onBeforeUnmount } from 'vue'
const editor = ref()
const privatePlans = ref([])
const managing = ref(false)
const reading = ref(false)
const page = ref(1)
async function openPlans(number) {
  if (reading.value) return
  reading.value = true
  managing.value = true
  try {
    privatePlans.value = await listPlans(number)
    page.value = number
  } catch { managing.value = false }
  finally { reading.value = false }
}
const now = ref(Date.now())
const clock = setInterval(() => { now.value = Date.now() },1000)
onBeforeUnmount(() => clearInterval(clock))
async function change(entry, action) {
  if (action === 'cancel' && !await ElMessageBox.confirm('确定移除这项安排吗？如有自习同伴，对方也会收到通知。','移除日程').then(() => true).catch(() => false)) return
  if (loading.value) return
  loading.value = true
  try {
    await changePlan(entry.id,action)
    if (managing.value) await openPlans(privatePlans.value.length === 1 && page.value > 1 ? page.value - 1 : page.value)
    await loadSchedule()
  } finally { loading.value = false }
}

const props = defineProps({ preview: Boolean })
const route = useRoute()
const schedule = ref(null)
const reviewCount = ref(null)
const loading = ref(true)
const failed = ref(false)
const week = computed(() => calendarDays(schedule.value))
const selected = ref('')
const selectedDay = computed(() => week.value.find(d => d.date === selected.value) || week.value[0])

watch([week, () => route.query.day], ([days, day]) => {
  if (props.preview) {
    selected.value = (days.find(d => d.items.length) || days[0]).date
  } else {
    selected.value = days.some(d => d.date === day) ? day : ''
  }
}, { immediate: true })

const visibleDays = computed(() => {
  const days = week.value.filter(d => d.items.length && (!selected.value || d.date === selected.value))
  const undated = schedule.value?.entries?.filter(e => !e.startTime) || []
  if (!selected.value && undated.length) days.push({ label: '日期待定', date: 'unknown', items: undated })
  return days
})

function timeRange(entry) {
  if (entry.kind==='offer') {
    const left = Math.ceil((Date.parse(entry.startTime.replace(' ','T')+'+08:00')-now.value)/1000)
    return left>0 ? '剩余 '+Math.floor(left/60)+' 分 '+left%60+' 秒确认递补' : '确认时间已过'
  }
  if (entry.kind==='handoff') return entry.startTime.slice(0,16).replace('T',' ')+' 交接 · 预留 15 分钟'
  if (!entry.startTime) return '开始时间待定'
  const start = entry.startTime.slice(0, 16).replace('T', ' ')
  if (!entry.endTime) return `${start} 开始，结束时间待定`
  const sameDay = entry.endTime.slice(0, 10) === entry.startTime.slice(0, 10)
  const end = sameDay ? entry.endTime.slice(11, 16) : entry.endTime.slice(0, 16).replace('T', ' ')
  return `${start} 至 ${end}`
}

async function loadSchedule() {
  loading.value = true
  failed.value = false
  try {
    schedule.value = await loadWeek()
    reviewCount.value = schedule.value.reviewCount
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadSchedule)
</script>

<style scoped src="../../../styles/records.css" />
<style scoped>
.private-plans { max-height:54vh; min-height:60px; overflow:auto; }
.private-plans div { display:flex; align-items:center; gap:12px; justify-content:space-between; border-bottom:1px solid var(--line); padding:12px 0; }
.private-plans span { overflow-wrap:anywhere; min-width:0; }
.private-plans small { display:block; margin-top:6px; }
.private-plans button { flex:none; }
.plan-tools { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; position:relative; z-index:1; margin:8px 0; }
.ticket-info .conflict { color:var(--campus-clay); font-weight:600; }
.ticket-info > a.place-link::after { content:none; }
.campus-schedule { min-height: 80px; padding-block: 6px; container-type: inline-size; }
.schedule-head, .review-link { display: flex; gap: 6px; align-items: center; }
.schedule-head { justify-content: space-between; flex-wrap: wrap; }
.schedule-head h2 { font-size: 19px; }
.review-link { color: var(--brand); min-height: 38px; font-size: 14px; font-weight: 570; }
.week { display: grid; grid-template-columns: repeat(8, 1fr); gap: 9px; margin: 12px 0; }
.week button {
  cursor: pointer;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  border: none; background: var(--surface-2); color: var(--ink-2); border-radius: 22px; font-size: 13px; padding: 8px 0 6px;
}
.preview .week { grid-template-columns: repeat(7, minmax(0,1fr)); padding-bottom: 12px; border-bottom: 1px dashed var(--line-strong); }
.preview .week button:not([aria-pressed=true]) { background: none; }
.week b { font: 600 16px/1.15 Arial,sans-serif; }
.week button:hover { background: var(--brand-soft); }
.week button[aria-pressed=true] { color: var(--brand-ink); background: var(--brand); }
.week i { width: 4px; aspect-ratio: 1; border-radius: 50%; }
.week i.marked { background: var(--brand); }
.week [aria-pressed=true] i.marked { background: var(--sun); }
.schedule-day { font-size: 16px; margin-top: 24px; }
.ticket {
  --paper-color: color-mix(in srgb, var(--gold-soft), var(--sun) 14%);
  --stamp: var(--campus-clay);
  position: relative;
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 100px;
  align-items: stretch;
  margin-top: 12px;
  border-radius: 14px;
  background: var(--paper-color);
}
.ticket.approved { --paper-color: var(--brand-soft); --stamp: var(--brand-strong); }
.preview .ticket.approved {
  --paper-color: color-mix(in srgb, var(--gold-soft), var(--sun) 20%);
  --stamp: var(--campus-clay);
}
.preview .ticket:not(.approved) { --paper-color: var(--surface-2); --stamp: var(--ink-2); }
.stub, .ticket-info, .ticket-state { display: flex; align-items: center; justify-content: center; }
.stub {
  flex-direction: column; gap: 6px; color: var(--stamp); border-radius: 14px 0 0 14px;
  font-size: 17px; background: color-mix(in srgb, var(--stamp) 9%, transparent);
}
.ticket-info { flex-direction: column; align-items: start; padding: 16px; gap: 3px; overflow-wrap: anywhere; }
.ticket-info > a { font-size: 17px; color: var(--ink); font-weight: 650; }
.ticket-info > a:hover { color: var(--brand-strong); }
.ticket-info > a::after { content: ''; position: absolute; inset: 0; border-radius: 14px; }
.ticket-info span { color: var(--ink-2); font-size: 13px; }
.ticket-state { position: relative; border-left: 1.5px dashed color-mix(in srgb, var(--stamp) 38%, transparent); pointer-events: none; }
.ticket-state::before, .ticket-state::after {
  content: ''; position: absolute; left: -9px; top: -8px; width: 16px; height: 16px;
  border-radius: 50%; background: var(--surface);
}
.ticket-state::after { top: auto; bottom: -8px; }
.ticket-state em {
  transform: rotate(-10deg); color: var(--stamp); border: 1.5px solid;
  padding: 2px 7px; border-radius: 5px; font-style: normal; font-size: 14px; font-weight: 700;
  transition: transform .2s;
}
.ticket:hover .ticket-state em { transform: rotate(-3deg); }
@container (max-width: 500px) {
  .week { gap: 4px; }
  .week button { font-size: 12px; background: transparent; }
  .ticket { grid-template-columns: minmax(0, 1fr) 72px; }
  .ticket-info { padding: 13px; }
  .ticket-info > a { font-size: 15px; }
  .ticket-info span { font-size: 12px; }
  .stub { display: none; }
  .preview .ticket { grid-template-columns: 52px minmax(0,1fr) 68px; }
  .preview .stub { display: flex; font-size: 13px; }
  .preview .ticket-info { padding-inline: 10px; }
  .ticket-state em { font-size: 13px; }
}
</style>
