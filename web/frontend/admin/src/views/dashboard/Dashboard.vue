<template>
  <div class="dashboard">
    <section class="admin-greeting">
      <svg class="dh-plane" viewBox="0 0 300 125" fill="none" aria-hidden="true"><path d="M2 109c37 17 142-12 134-62-5-29-54-5-34 23 23 32 104 26 148-33" stroke="#528968" stroke-width="1.7" stroke-dasharray="5 7" stroke-linecap="round" opacity=".58"/><g stroke="#316648" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="m232 15 62-10-31 42-6-19Z" fill="#fffdf0"/><path d="m257 28 37-23-43 16-2 18Z" fill="#faca56"/><path d="m249 39 15-7-7-4Z" fill="#f3b43e"/></g></svg>
      <img class="campus" :src="base + 'images/campus-map.webp'" alt="" />
      <div>
        <h1>欢迎回来，校园管理员<span class="wt-rays" aria-hidden="true"></span></h1>
        <p>{{ dateLabel }}<i></i>{{ pending.total === null ? '待办概览' : '待审核与举报 ' + pending.total + ' 项' }}</p>
        <div class="quick">
          <RouterLink :to="startTarget">开始审核 <CampusIcon name="arrow" :size="16" /></RouterLink>
          <RouterLink to="/notice/edit"><CampusIcon name="edit" :size="16" />发布公告</RouterLink>
        </div>
      </div>
    </section>
    <div v-if="errors.length" class="dashboard-error" role="alert">
      <span>未能加载：{{ errors.join('、') }}。空白区域不代表没有数据。</span>
      <button class="text-btn" :disabled="loading" @click="loadDashboard">重新加载</button>
    </div>
    <section class="stat-grid wt-card">
      <RouterLink v-for="c in cards" :key="c.label" class="stat-card" :to="c.to">
        <small><CampusIcon :name="c.icon" :size="17" :style="{color:c.color}" />{{ c.label }}</small>
        <DashboardCount :value="c.value" />
        <span>{{ c.note }}</span>
        <svg v-if="c.values?.length > 1" viewBox="0 0 90 40" class="spark" :style="{ color:c.color }" aria-hidden="true">
          <defs><linearGradient :id="'spark-' + c.icon" x1="0" x2="0" y1="0" y2="1">
            <stop stop-color="currentColor" stop-opacity=".24" /><stop offset="1" stop-color="currentColor" stop-opacity="0" />
          </linearGradient></defs>
          <path :d="spark(c.values) + ' L90 40 H0Z'" :fill="'url(#spark-' + c.icon + ')'" />
          <path :d="spark(c.values)" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        </svg>
      </RouterLink>
    </section>
    <div class="work-grid">
      <DashboardQueue :version="revision" @failed="queueError = true" />
      <div class="admin-charts">
        <section class="wt-card chart-panel">
          <div class="panel-head">
            <h2>活跃用户趋势</h2>
            <div class="period">
              <button v-for="days in [7,30]" :key="days" :aria-pressed="period === days"
                @click="period = days; rebuildCharts()">{{ days }} 天</button>
            </div>
          </div>
          <div ref="trendRef" class="chart" role="img" :aria-label="'近 ' + period + ' 天每日活跃用户趋势图'" />
          <p class="trend-note">按注册、最近登录、AI 调用及发布记录去重。仅有历史登录记录的用户可能漏计。</p>
        </section>
        <section class="wt-card chart-panel">
          <div class="panel-head">
            <h2>{{ showLost ? '失物状态' : '各模块发布量' }}</h2>
            <div class="period">
              <button :aria-pressed="!showLost" @click="showLost = false">分类</button>
              <button :aria-pressed="showLost" @click="showLost = true">失物</button>
            </div>
          </div>
          <div ref="moduleRef" class="chart" :class="{ off:showLost }" role="img" aria-label="各模块发布量柱状图" />
          <div ref="pieRef" class="chart" :class="{ off:!showLost }" role="img" aria-label="失物状态分布图" />
        </section>
      </div>
    </div>
    <section class="wt-card outcomes">
      <h2>服务成效</h2>
      <p v-if="errors.includes('服务成效')" role="status">服务成效暂时不可用，请点击下方刷新。</p>
      <div class="outcome-grid">
        <article v-for="m in measures" :key="m.code">
          <div><b>{{ definitions[m.code][0] }}</b><strong>{{ m.total ? (100*m.completed/m.total).toFixed(1)+'%' : '暂无样本' }}</strong></div>
          <progress v-if="m.total" :value="m.completed" :max="m.total" :aria-label="definitions[m.code][0]"></progress>
          <small>{{ m.completed }} / {{ m.total }} · {{ definitions[m.code][1] }}</small>
        </article>
      </div>
    </section>
    <footer>
      <span role="status">{{ loading || pending.loading ? '正在更新概览' : errors.length || pending.failed || queueError ? '部分数据加载失败' : '概览数据已更新' }}</span>
        <button type="button" class="text-btn" :disabled="loading || pending.loading"
          @click="loadDashboard">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M20 5v6h-6M20 10a8 8 0 1 0-1 7" />
          </svg>
          {{ pending.failed ? '重试更新' : '刷新数据' }}
        </button>
      <p v-if="pending.failed" role="status">{{ pending.counts ? '待办数更新失败，以下为上次结果。' : '暂时无法读取待办数，仍可进入各队列。' }}</p>
    </footer>
  </div>
</template>

<script setup>
import DashboardQueue from './DashboardQueue.vue'
import CampusIcon from '../../components/wt/CampusIcon.vue'
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GraphicComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  GraphicComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer
])
import DashboardCount from './DashboardCount.vue'
import { statsOverview, statsTrend, statsModule, statsPie } from '../../api/stats'
import { readChartPalette, chartSeries, chartBase } from '../../utils/chartTheme'
import { adminRoutes } from '../../router'
import { pendingQueues } from '../../layout/adminNavigation.mjs'
import { useAdminPendingStore } from '../../store/adminPending'

import request from '../../api/request'
const measures = ref([])
const definitions = {
  attendance:['活动到场率','已结束活动中已签到 / 已通过报名'],
  found:['寻物找回率','已完成 / 审核通过且未下架的寻物启事'],
  exchange:['互换完成率','已完成 / 已接受、完成及取消的预约'],
  study:['双人打卡率','双方打卡 / 已结束且接受的自习'],
  ai:['AI 调用成功率','近七天成功调用 / 全部调用'],
  agent:['校园向导运行成功率','近七天成功运行 / 全部运行']
}
const pending = useAdminPendingStore()
const queues = pendingQueues(adminRoutes)

const overview = ref({})
const trendRef = ref()
const moduleRef = ref()
const pieRef = ref()
const base = import.meta.env.BASE_URL
const revision = ref(0)
const queueError = ref(false)
const period = ref(7)
const showLost = ref(false)
const trends = ref({})
const startTarget = computed(() => {
  const queue = queues.find(q => !['ai','report'].includes(q.key) && pending.counts?.[q.key] > 0)
  return { name:queue?.to.name || 'ActivityAudit', query:{ view:'pending', review:'next' } }
})
let charts = []
const chartBuilders = new Map()
const palette = ref(readChartPalette())
const seriesColors = computed(() => chartSeries(palette.value))
const loading = ref(true)
const errors = ref([])
let disposed = false
const resizeObserver = new ResizeObserver(() => charts.forEach(chart => chart.resize()))
function disposeCharts() {
  resizeObserver.disconnect()
  charts.forEach(chart => chart.dispose())
  charts = []
  chartBuilders.clear()
}

function spark(data) {
  const points = data.slice(-12)
  const min = Math.min(...points)
  const scale = Math.max(1, Math.max(...points) - min)
  return points.map((v,i) => (i ? 'L' : 'M') + (90*i/(points.length-1)) + ' ' + (34-28*(v-min)/scale)).join(' ')
}
function comparison(values, fallback) {
  if (!values?.length || values.length < 2) return fallback
  const diff = values.at(-1) - values.at(-2)
  return diff === 0 ? '与昨日持平' : '较昨日 ' + (diff > 0 ? '↑ ' : '↓ ') + Math.abs(diff).toLocaleString()
}

const dateLabel = (() => {
  const d = new Date()
  const week = '日一二三四五六'[d.getDay()]
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日　星期${week}`
})()

const cards = computed(() => {
  const p = palette.value
  const { userGrowth, dailyActiveUsers, aiCalls } = trends.value
  const { totalUsers, todayActiveUsers, todayAiCalls, pendingAudits } = overview.value
  return [
    { label:'总用户数', value:totalUsers ?? '—', icon:'users', color:p.brand, values:userGrowth, note:comparison(userGrowth,'累计注册'), to:'/user' },
    { label:'今日活跃', value:todayActiveUsers ?? '—', icon:'activity', color:p.info, values:dailyActiveUsers, note:comparison(dailyActiveUsers,'活跃用户'), to:'/user' },
    { label:'今日 AI 调用', value:todayAiCalls ?? '—', icon:'spark', color:p.accent, values:aiCalls, note:comparison(aiCalls,'查看调用日志'), to:'/ai/logs' },
    { label:'待审核内容', value:pendingAudits ?? '—', icon:'review', color:p.success, note:pending.counts ? '其中风险提示 ' + (pending.counts.ai || 0) + ' 条' : '进入审核队列', to:startTarget.value }
  ]
})

async function loadOutcomes() {
  try {
    const data = await request.get('/stats/outcomes')
    const valid = Array.isArray(data) && data.length && data.every(row =>
      row && Object.hasOwn(definitions, row.code) &&
      Number.isSafeInteger(row.total) && Number.isSafeInteger(row.completed) &&
      row.completed >= 0 && row.completed <= row.total
    )
    if (!valid) throw new Error('服务成效数据不可用')
    measures.value = data
  } catch {
    measures.value = []
    errors.value.push('服务成效')
  }
}

async function loadDashboard() {
  pending.refresh()
  loading.value = true
  errors.value = []
  trends.value = {}
  queueError.value = false
  revision.value++
  disposeCharts()
  await Promise.all([loadOutcomes(), (async () => {
  // 数字卡片
  try { overview.value = await statsOverview() } catch (e) { overview.value = {}; errors.value.push('数字概览') }
  })(), (async () => {
  try {
    const trend = await statsTrend()
    if (!Array.isArray(trend.dailyActiveUsers) || trend.dailyActiveUsers.length !== trend.dates.length) {
      throw new Error('活跃趋势数据不可用')
    }
    trends.value = trend
    renderChart(trendRef.value, () => {
      const p = palette.value
      return {
        tooltip: { trigger: 'axis', valueFormatter: value => `${value} 人` },
        legend: { show: false },
        xAxis: { type: 'category', data: trend.dates.slice(-period.value).map(d => d.slice(-5).replace('-','/')), boundaryGap:false, axisTick: { show: false }, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 } },
        yAxis: { type: 'value', minInterval: 1, axisLabel: { color: p.ink2 }, splitLine: { lineStyle: { color: p.line, type: 'dashed' } } },
        series: [
          {
            name: '每日活跃用户', type: 'line', smooth: .28, data: trend.dailyActiveUsers.slice(-period.value),
            showSymbol: period.value === 7, symbolSize: 7, lineStyle: { width: 3 }, color: p.brand,
            areaStyle: {
              color: {
                type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [{ offset: 0, color: p.brand + '50' }, { offset: 1, color: p.brand + '03' }]
              }
            }
          }
        ],
        grid: { left: 44, right: 24, bottom: 30, top: 18 }
      }
    })
  } catch (e) { errors.value.push('趋势图') }
  })(), (async () => {
  // 模块发布量柱状
  try {
    const moduleData = await statsModule()
    renderChart(moduleRef.value, () => {
      const p = palette.value
      return {
        tooltip: {},
        legend: { show: false },
        xAxis: { type: 'category', data: moduleData.map((d) => d.name), axisTick: { show: false }, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 } },
        yAxis: { type: 'value', axisTick: { show: false }, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 }, splitLine: { lineStyle: { color: p.line, type: 'dashed' } } },
        series: [{
          type: 'bar', data: moduleData.map((d) => d.value), color: seriesColors.value[0], barMaxWidth: 34,
          itemStyle: { borderRadius: [6, 6, 0, 0] },
          // 柱顶直接标数值，免得读者对着 y 轴估算
          label: { show: true, position: 'top', color: p.ink2, fontSize: 11 }
        }],
        grid: { left: 35, right: 15, bottom: 25, top: 24 }
      }
    })
  } catch (e) { errors.value.push('模块发布量') }
  })(), (async () => {
  // 双饼图
  try {
    const pie = await statsPie()
    const lostTotal = (pie.lostStatus || []).reduce((sum, d) => sum + (Number(d.value) || 0), 0)
    renderChart(pieRef.value, () => {
      const p = palette.value
      return {
        tooltip: { trigger: 'item' },
        legend: { icon: 'circle', itemWidth: 10, itemGap: 12, bottom: 0, textStyle: { color: p.ink2 } },
        // 环心放总数，否则圆环中间是一块空白
        graphic: [
          { type: 'text', left: 'center', top: '38%', style: { text: String(lostTotal), fill: p.ink, fontSize: 22, fontWeight: 700, textAlign: 'center' } },
          { type: 'text', left: 'center', top: '48%', style: { text: '条失物信息', fill: p.ink2, fontSize: 12, textAlign: 'center' } }
        ],
        series: [
          {
            name: '失物状态', type: 'pie', radius: ['53%', '73%'], center: ['50%', '43%'], padAngle: 2, itemStyle: { borderRadius: 5 },
            data: pie.lostStatus, label: { show: false }, emphasis: { scaleSize: 5 }, color: seriesColors.value
          }
        ]
      }
    })
  } catch (e) { errors.value.push('失物状态') }
  })() ])
  loading.value = false
}
const themeObserver = new MutationObserver(() => {
  if (disposed) return
  rebuildCharts()
})

onMounted(() => {
  loadDashboard()
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})
onBeforeUnmount(() => { disposed = true; themeObserver.disconnect(); disposeCharts() })

// 合并梧桐校园图表基底（文字/提示框/图例色），保证大屏观感统一
function mergeTheme(option) {
  const base = chartBase(palette.value)
  return {
    ...base,
    ...option,
    animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    textStyle: { ...base.textStyle, ...(option.textStyle || {}) },
    tooltip: option.tooltip ? { ...base.tooltip, ...option.tooltip } : base.tooltip,
    legend: option.legend ? { ...base.legend, ...option.legend } : base.legend,
  }
}

// build 是"按当前调色板生成 option"的函数：主题切换后重新执行即可换色，不需要重新请求数据
function renderChart(el, build) {
  if (!el || disposed) return
  chartBuilders.set(el, build)
  const chart = echarts.init(el)
  chart.setOption(mergeTheme(build()))
  charts.push(chart)
  resizeObserver.observe(el)
}

function rebuildCharts() {
  const builds = new Map(chartBuilders)
  palette.value = readChartPalette()
  disposeCharts()
  builds.forEach((build, el) => renderChart(el, build))
}
</script>

<style scoped>
.outcomes { padding:22px; }
.outcomes h2 { margin:0 0 18px; font-size:18px; }
.outcome-grid { display:grid; gap:22px 28px; grid-template-columns:repeat(auto-fit,minmax(min(245px,100%),1fr)); }
.outcome-grid article { display:grid; gap:8px; align-content:start; }
.outcome-grid article div { display:flex; justify-content:space-between; gap:8px; font-size:14px; }
.outcome-grid small { color:var(--ink-3); line-height:1.55; }
.outcome-grid progress { width:100%; height:7px; accent-color:var(--brand); }
.outcome-grid strong { color:var(--brand-strong); }
.dashboard { --in:24px; display:grid; grid-template-columns:minmax(0,1fr); gap:var(--gap); }
.admin-greeting { position:relative; isolation:isolate; overflow:hidden; border-radius:var(--r-md); display:flex; align-items:center; padding:25px 32px; min-height:clamp(174px,12.3vw,230px); background:#dff3e4; color:#143e2c; }
.campus { position:absolute; right:0; top:0; width:min(58%,790px); height:100%; z-index:-1; object-fit:cover; object-position:50% 7%; mask-image:linear-gradient(90deg,transparent,#000 27%); }
.dh-plane { position:absolute; width:22%; max-width:282px; left:33%; bottom:20%; pointer-events:none; z-index:0; }
h1 { font-size:29px; font-weight:720; line-height:1.35; letter-spacing:-.7px; }
.admin-greeting p { display:flex; align-items:center; margin:6px 0 19px; color:#456754; font-size:14px; }
.admin-greeting i { width:1px; height:13px; background:#9dbda8; margin-inline:12px; }
.quick,.quick a,.stat-card small,.text-btn { display:flex; align-items:center; gap:9px; }
.quick a { min-height:37px; border-radius:10px; background:#ffffffed; padding-inline:16px; font-weight:550; }
.quick a:first-child { background:#08784c; color:white; }
.quick a:hover { box-shadow:0 2px 9px #1a4c3026; }
html[data-theme=dark] .admin-greeting { background:#1c402f; color:var(--ink); }
html[data-theme=dark] .admin-greeting p { color:var(--ink-2); }
html[data-theme=dark] .campus { filter:brightness(.7); }
.quick a:last-child { color:#204d38; }
.stat-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); overflow:hidden; }
.stat-card { position:relative; padding:19px var(--in); display:grid; justify-items:start; gap:3px; }
.stat-card + .stat-card::before { content:""; position:absolute; inset:20px auto 20px 0; width:1px; background:var(--line); }
.stat-card:hover { background:var(--surface-2); }
.stat-card small { font-size:14px; font-weight:550; color:var(--ink-2); gap:7px; }
.stat-card b { font-size:30px; font-weight:680; line-height:1.3; letter-spacing:-.8px; }
.stat-card > span { color:var(--ink-3); font-size:12px; }
.spark { width:30%; max-width:106px; position:absolute; right:9%; bottom:25%; }
.work-grid { display:grid; grid-template-columns:minmax(0,1.48fr) minmax(340px,1fr); gap:var(--gap); align-items:start; }
.admin-charts { min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:var(--gap); }
.chart-panel { padding:21px var(--in) 16px; position:relative; }
.panel-head,footer,.dashboard-error { display:flex; align-items:center; justify-content:space-between; gap:10px; }
h2 { font-size:18px; font-weight:650; }
.period { display:flex; background:var(--surface-2); padding:3px; border-radius:9px; }
.period button,.text-btn { color:var(--ink-3); background:transparent; border:0; border-radius:7px; font-size:12px; cursor:pointer; }
.period button { padding:5px 11px; }
.period [aria-pressed=true] { background:var(--surface); color:var(--brand); box-shadow:0 1px 4px #143b2321; font-weight:600; }
.chart { width:100%; height:clamp(185px,15vw,240px); margin-top:10px; }
.chart.off { height:0; overflow:hidden; visibility:hidden; margin-top:0; }
.chart-panel:has(.off) .chart { height:225px; }
.chart-panel .chart.off { position:absolute; inset:53px var(--in) auto; width:auto; }
.trend-note,footer { color:var(--ink-3); font-size:12px; }
footer { flex-wrap:wrap; justify-content:flex-end; }
.text-btn { color:var(--brand); font-weight:550; }
.dashboard-error { background:var(--error-soft); color:var(--error); border-radius:12px; padding:12px 16px; }
@media(max-width:1210px) {
  .dashboard { --in:17px; }
  .dh-plane { width:17%; left:38%; }
  .admin-greeting { padding-left:23px; }
  h1 { font-size:26px; }
  .stat-card b { font-size:26px; }
  .work-grid { grid-template-columns:minmax(0,1.4fr) minmax(318px,1fr); }
}
@media(max-width:820px) {
  .work-grid { grid-template-columns:minmax(0,1fr); }
  .admin-charts { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .dh-plane { display:none; }
  .campus { width:70%; }
}
@media(max-width:705px) {
  .dashboard { --in:15px; }
  .admin-charts { grid-template-columns:minmax(0,1fr); }
  .stat-grid { grid-template-columns:1fr 1fr; }
  .stat-card { padding-block:12px; gap:1px; }
  .stat-card:nth-child(3)::before { display:none; }
  .stat-card:nth-child(n+3) { border-top:1px solid var(--line); }
  .stat-card b { font-size:24px; }
  .stat-card small { font-size:13px; }
  .stat-card > span { font-size:11px; }
  .spark { width:26%; bottom:34%; }
  .admin-greeting { min-height:157px; padding:18px 15px; }
  .campus { width:84%; right:-14%; object-position:57% 45%; mask-image:linear-gradient(90deg,transparent 36%,#0002 51%,#000 79%); }
  h1 { font-size:clamp(17px,5vw,23px); }
  .admin-greeting p { font-size:12px; margin:7px 0 16px; }
  .admin-greeting i { margin-inline:7px; }
  .quick a { font-size:13px; padding-inline:11px; min-height:35px; gap:6px; }
}
@media(max-width:360px) {
  .campus { mask-image:linear-gradient(90deg,transparent 47%,#0002 61%,#000 81%); }
  .admin-greeting p { font-size:11px; }
  .spark { width:20%; right:7%; }
  .stat-card b { font-size:21px; }
}
</style>
