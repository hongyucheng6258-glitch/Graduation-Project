<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useUserStore } from '../store/user'
import { loadWeek } from '../api/agenda'
import { taskTarget } from '../utils/agenda.mjs'
import CampusIcon from './wt/CampusIcon.vue'
import { calendarDays } from '../utils/calendarDays.mjs'

const emit = defineEmits(['loaded'])
const user = useUserStore()
const openSchedule = inject('openCampusSchedule')
const schedule = ref(null)
const busy = ref(false)
const error = ref(false)
const selected = ref(0)
const days = computed(() => calendarDays(schedule.value))
const day = computed(() => days.value[selected.value])
const path = computed(() => '/activity/my-signup?tab=schedule&day=' + day.value.date)
let version = 0
async function load() {
  const current = ++version
  schedule.value = null
  emit('loaded', [])
  error.value = false
  busy.value = user.isLoggedIn
  if (!user.isLoggedIn) return
  try {
    const result = await loadWeek()
    if (current === version) {
      schedule.value = result
      emit('loaded', result.suggestions || [])
    }
  } catch {
    if (current === version) error.value = true
  } finally {
    if (current === version) busy.value = false
  }
}
watch(() => user.isLoggedIn, load, { immediate: true })
</script>
<template>
  <section class="campus-agenda" aria-label="我的日程">
    <header>
      <RouterLink :to="path">我的日程</RouterLink>
      <RouterLink :to="path" class="date">{{ day.label }} <CampusIcon name="next" :size="16" /></RouterLink>
    </header>
    <RouterLink v-if="schedule?.urgent.length" class="text-btn" :to="taskTarget(schedule.urgent[0])">{{ schedule.urgent.length }} 项待处理 · {{ schedule.urgent[0].title }}</RouterLink>
    <div class="week">
      <button v-for="(d,index) in days" :key="d.date" type="button" :aria-pressed="index === selected"
        :aria-label="d.label + (d.items.length ? '，' + d.items.length + '项安排' : '')" @click="selected=index">
        <span>{{ d.weekday }}</span><b>{{ d.number }}</b><i :class="{ marked: d.items.length }" />
      </button>
    </div>
    <div class="agenda-items" aria-live="polite">
      <p v-if="busy">正在查看日程…</p>
      <p v-else-if="error">日程加载失败 <button class="text-btn" type="button" @click="load">重新加载</button></p>
      <template v-else-if="day.items.length">
        <RouterLink v-for="item in day.items.slice(0,2)" :key="item.key || item.activityId" class="event" :to="taskTarget(item)">
          <time>{{ item.startTime.slice(0,10) < day.date ? '进行中' : item.startTime.slice(11,16) }}</time>
          <span><b>{{ item.title }}</b><small>{{ item.conflict ? '时间重叠 · ' : item.signupStatus === 1 ? '' : (item.label || '待审批')+' · ' }}{{ item.location || '地点待定' }}</small></span>
        </RouterLink>
        <RouterLink v-if="day.items.length > 2" class="text-btn" :to="path">查看当天全部 {{ day.items.length }} 项</RouterLink>
      </template>
      <template v-else>
        <div class="empty">
          <b>{{ !user.isLoggedIn ? '登录后查看个人日程' : (selected === 0 ? '今天' : day.short) + '还没有安排' }}</b>
          <small>{{ user.isLoggedIn ? '课程、活动与交接会显示在这里' : '查看未来七天的活动和报名进度' }}</small>
        </div>
        <RouterLink class="cta" :to="user.isLoggedIn ? '/activity' : path">
          {{ user.isLoggedIn ? '看看校园活动' : '登录查看' }}<CampusIcon name="arrow" :size="16" />
        </RouterLink>
      </template>
    </div>
    <button type="button" class="compact" aria-haspopup="dialog" @click="openSchedule">
      <CampusIcon name="calendar" :size="18" /><b>{{ selected ? day.short : '今日' }}</b>
      <span v-if="schedule?.urgent.length">{{ schedule.urgent.length }} 项待处理</span>
      <span v-else-if="day.items[0]">{{ day.items[0].startTime.slice(11,16) }}　{{ day.items[0].title }}</span>
      <span v-else>{{ !user.isLoggedIn ? '登录查看我的日程' : busy ? '查看日程' : error ? '查看我的日程' : '暂无活动安排' }}</span>
      <small>{{ day.items.length ? '共 ' + day.items.length + ' 项' : '一周日程' }}</small><CampusIcon name="next" :size="16" />
    </button>
  </section>
</template>
<style scoped>
.campus-agenda {
  display: flex; flex-direction: column; min-width: 0; min-height: 302px;
  padding: clamp(18px,1.8vw,26px) clamp(17px,1.85vw,27px) 16px;
  background: var(--surface); border: 1px solid var(--line); border-radius: 19px;
}
header,.date,.week button,.agenda-items,.event,.cta,.compact { display: flex; align-items: center; }
header { justify-content: space-between; }
header a:first-child { font-size: 20px; letter-spacing: -.02em; font-weight: 700; color: var(--ink); }
.date,.agenda-items p,.event small,.empty small,.compact small { font-size: 13px; color: var(--ink-3); }
.date { gap: 4px; }
.week { display: grid; grid-template-columns: repeat(7,1fr); gap: 4px; padding: clamp(12px,1.2vw,19px) 0; border-bottom: 1px dashed var(--line-strong); }
.week button { padding: 9px 0 6px; border: 0; background: none; color: var(--ink-3); font-size: 13px; line-height: 1.25; border-radius: 22px; cursor: pointer; flex-direction: column; gap: 6px; }
.week button:hover,.cta { background: var(--brand-soft); }
.week b { color: var(--ink); font: 600 16px/1.1 Arial,sans-serif; }
.week button[aria-pressed=true] { background: var(--brand); color: var(--brand-ink); }
.week [aria-pressed=true] b { color: inherit; }
.week i { width: 4px; height: 4px; border-radius: 50%; }
.week .marked { background: var(--brand); }
.week [aria-pressed=true] .marked { background: var(--sun); }
.agenda-items { flex: 1; padding-top: 10px; flex-direction: column; align-items: start; justify-content: space-evenly; gap: 7px; }
.event { min-width: 0; width: 100%; gap: 14px; color: var(--ink); }
.event time { font: 600 16px Arial, sans-serif; flex: none; }
.event span { min-width: 0; padding-left: 12px; border-left: 3px solid var(--brand); line-height: 1.4; }
.event:nth-child(even) span { border-color: var(--sun); }
.event b,.event small,.empty small,.compact span { display: block; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.empty b,.event b { font-size: 15px; font-weight: 620; }
.event small,.empty small { margin-top: 4px; }
.cta { padding: 7px 15px; font-size: 13px; line-height: 1.5; font-weight: 600; border-radius: 22px; gap: 8px; }
.cta:hover { background: var(--brand-line); }
.event:hover,header a:hover { color: var(--brand); }
.compact { display: none; width: 100%; text-align: left; border: 0; background: transparent; cursor: pointer; color: var(--brand); }
@media(max-width:1190px){
  .campus-agenda { padding: 14px 16px 12px; min-height: 246px; }
  header a:first-child { font-size: 18px; }
  .week { padding: 9px 0; gap: 2px; }
  .week button { padding-block: 6px; gap: 4px; }
  .event { gap: 9px; }
  .event b { font-size: 14px; }
  .event time { font-size: 15px; }
}
@media(max-width:940px){
  .campus-agenda { min-height: 0; padding: 0; border-radius: 14px; }
  header,.week,.agenda-items,.campus-agenda > .text-btn { display: none; }
  .compact { display: flex; font-size: 13px; padding: 13px; gap: 8px; min-height: 48px; }
  .compact b,.compact small,.compact svg { flex: none; }
  .compact span { flex: 1; color: var(--ink); }
  .compact small { font-size: 12px; }
}
</style>
