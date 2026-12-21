<template>
  <div class="dashboard">
    <!-- V2 问候头 -->
    <section class="admin-greeting">
      <div>
        <p class="greet-date">{{ dateLabel }}</p>
        <h1>欢迎回来，校园管理员</h1>
        <span class="greet-sub">今天的校园，也交给你了。这里是今日运营概览。</span>
      </div>
      <span class="system-pill" :class="{ warn: errors.length }">
        <i></i>
        {{ loading ? '正在更新概览' : errors.length ? '部分数据加载失败' : '概览数据已更新' }}
      </span>
    </section>

    <div v-if="errors.length" class="dashboard-error" role="alert">
      <span>未能加载：{{ errors.join('、') }}。空白区域不代表没有数据。</span>
      <button class="text-btn" :disabled="loading" @click="loadDashboard">重新加载</button>
    </div>
    <!-- 统计卡 -->
    <section class="stat-grid">
      <div v-for="c in cards" :key="c.label" class="stat-card">
        <span class="stat-icon" :style="{ background: c.soft, color: c.color }">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="c.icon"></svg>
        </span>
        <div class="stat-copy">
          <small>{{ c.label }}</small>
          <DashboardCount :value="c.value" />
        </div>
      </div>
    </section>

    <section class="chart-panel pending-panel" aria-labelledby="pending-title">
      <div class="panel-head">
        <div>
          <h2 id="pending-title">待办工作台</h2>
          <span>按优先级处理今日审核与社区事务</span>
        </div>
        <button type="button" class="text-btn" :disabled="loading || pending.loading"
          @click="loadDashboard">{{ pending.failed ? '重试更新' : '刷新数据' }} ↻</button>
      </div>
      <p v-if="pending.failed" class="pending-message" role="status">
        {{ pending.counts ? '待办数更新失败，以下为上次结果。' : '暂时无法读取待办数，仍可进入各队列。' }}
      </p>
      <div class="pending-grid">
        <RouterLink v-for="queue in queues" :key="queue.key" class="pending-link" :to="queue.to">
          <span>{{ queue.label }}</span>
          <DashboardCount class="pending-count" :value="pending.counts ? pending.counts[queue.key] ?? 0 : '—'" />
        </RouterLink>
      </div>
    </section>

    <!-- 图表区 -->
    <section class="admin-charts">
      <div class="chart-panel trend-panel">
        <div class="panel-head">
          <h3>近 30 天活跃趋势</h3>
          <span>每日活跃用户（人）</span>
        </div>
        <div ref="trendRef" class="chart" />
        <p class="trend-note">按注册、最近一次登录、AI 调用及发布记录去重；过去仅登录且后来再次登录的用户可能漏计。</p>
      </div>
      <div class="chart-panel donut-panel">
        <div class="panel-head">
          <h3>失物状态</h3>
          <span>分布一览</span>
        </div>
        <div ref="pieRef" class="chart donut" />
      </div>
    </section>

    <!-- 待办审核 + 模块发布量 -->
    <section class="admin-panels">
      <div class="chart-panel">
        <div class="panel-head">
          <h3>各模块发布量</h3>
          <span>内容生态一览</span>
        </div>
        <div ref="moduleRef" class="chart bar-chart" />
      </div>
      <div class="chart-panel">
        <div class="panel-head">
          <h3>待审闲置快捷处理</h3>
        </div>
        <div class="audit-table">
          <div v-for="a in pendingList" :key="a.id" class="audit-row">
            <span class="audit-type">闲置</span>
            <div>
              <b>{{ a.title }}</b>
              <small>{{ formatTime(a.createTime) }}</small>
            </div>
            <RouterLink class="text-btn" :to="{ name: 'IdleAudit', query: { record: String(a.id), view: 'pending' } }"
              :aria-label="`处理 ${a.title}`">处理 →</RouterLink>
          </div>
          <div v-if="loading" class="audit-empty" role="status">正在读取待审核内容…</div>
          <div v-else-if="errors.includes('待审核内容')" class="audit-empty">读取失败，请重试。</div>
          <div v-else-if="!pendingList.length" class="audit-empty">暂无待审核内容</div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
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
import { auditList } from '../../api/audit'
import { readChartPalette, chartSeries, chartBase } from '../../utils/chartTheme'
import { formatTime } from '../../utils/date'
import { adminRoutes } from '../../router'
import { pendingQueues } from '../../layout/adminNavigation.mjs'
import { useAdminPendingStore } from '../../store/adminPending'

const pending = useAdminPendingStore()
const queues = pendingQueues(adminRoutes)

const overview = ref({})
const trendRef = ref()
const moduleRef = ref()
const pieRef = ref()
const pendingList = ref([])
let charts = []
const chartBuilders = new Map()
const palette = ref(readChartPalette())
const seriesColors = computed(() => chartSeries(palette.value))
const softOf = (color, percent) => `color-mix(in srgb, ${color} ${percent}%, transparent)`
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

const ICONS = {
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3"/>',
  ai: '<path d="M9 3h6M10 3v3M14 3v3M12 7v2"/><rect x="5" y="12" width="14" height="9" rx="2"/><path d="M8 16h.01M12 16h.01M16 16h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
}

const dateLabel = (() => {
  const d = new Date()
  const week = '日一二三四五六'[d.getDay()]
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${week}`
})()

const cards = computed(() => {
  const p = palette.value
  return [
    { label: '总用户数', value: overview.value.totalUsers ?? '-', icon: ICONS.users, color: p.brand, soft: softOf(p.brand, 10) },
    { label: '今日活跃', value: overview.value.todayActiveUsers ?? '-', icon: ICONS.spark, color: p.success, soft: softOf(p.success, 10) },
    { label: '今日AI调用', value: overview.value.todayAiCalls ?? '-', icon: ICONS.ai, color: p.accent, soft: softOf(p.accent, 13) },
    { label: '待审核内容', value: overview.value.pendingAudits ?? '-', icon: ICONS.clock, color: p.warning, soft: softOf(p.warning, 11) }
  ]
})

async function loadDashboard() {
  pending.refresh()
  loading.value = true
  errors.value = []
  pendingList.value = []
  disposeCharts()
  await Promise.all([ (async () => {
  // 数字卡片
  try { overview.value = await statsOverview() } catch (e) { overview.value = {}; errors.value.push('数字概览') }
  })(), (async () => {
  // 待审核（前5条）
  try {
    const res = await auditList({ type: 'idle', pageNum: 1, pageSize: 5 })
    pendingList.value = Array.isArray(res) ? res : (res.list || [])
  } catch (e) { errors.value.push('待审核内容') }
  })(), (async () => {
  try {
    const trend = await statsTrend()
    if (!Array.isArray(trend.dailyActiveUsers) || trend.dailyActiveUsers.length !== trend.dates.length) {
      throw new Error('活跃趋势数据不可用')
    }
    renderChart(trendRef.value, () => {
      const p = palette.value
      return {
        tooltip: { trigger: 'axis', valueFormatter: value => `${value} 人` },
        legend: { show: false },
        xAxis: { type: 'category', data: trend.dates, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 } },
        yAxis: { type: 'value', name: '人', minInterval: 1, axisLabel: { color: p.ink2 }, splitLine: { lineStyle: { color: p.line } } },
        series: [
          { name: '每日活跃用户', type: 'line', smooth: true, data: trend.dailyActiveUsers, areaStyle: { color: softOf(p.brand, 12) }, color: seriesColors.value[0] }
        ],
        grid: { left: 48, right: 24, bottom: 30, top: 36 }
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
        xAxis: { type: 'category', data: moduleData.map((d) => d.name), axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 } },
        yAxis: { type: 'value', axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 }, splitLine: { lineStyle: { color: p.line } } },
        series: [{
          type: 'bar', data: moduleData.map((d) => d.value), color: seriesColors.value[0], barWidth: 34,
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
        legend: { bottom: 0, textStyle: { color: p.ink2 } },
        // 环心放总数，否则圆环中间是一块空白
        graphic: [
          { type: 'text', left: 'center', top: '38%', style: { text: String(lostTotal), fill: p.ink, fontSize: 22, fontWeight: 700, textAlign: 'center' } },
          { type: 'text', left: 'center', top: '48%', style: { text: '条失物信息', fill: p.ink2, fontSize: 12, textAlign: 'center' } }
        ],
        series: [
          {
            name: '失物状态', type: 'pie', radius: ['46%', '74%'], center: ['50%', '43%'],
            data: pie.lostStatus, label: { show: false }, emphasis: { label: { show: true, formatter: '{b}: {c}' } }, color: seriesColors.value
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
.dashboard-error { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 14px 18px; border: 1px solid var(--brand-line); border-radius: 12px; background: var(--surface); color: var(--ink-2); }
.dashboard { display: flex; flex-direction: column; gap: 16px; }

/* —— V2 问候头 —— */
.admin-greeting {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 126px;
  padding: 25px 28px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background:
    radial-gradient(circle at 88% 10%, color-mix(in srgb, var(--brand) 12%, transparent), transparent 34%),
    linear-gradient(110deg, var(--surface) 42%, var(--brand-soft));
  box-shadow: var(--shadow-sm);
}
.admin-greeting::after {
  content: ""; position: absolute; right: 13%; bottom: -58px; width: 150px; height: 150px;
  border: 22px solid color-mix(in srgb, var(--brand) 5%, transparent); border-radius: 50%; pointer-events: none;
}
.admin-greeting > * { position: relative; z-index: 1; }
.greet-date { font-size: 12px; color: var(--brand-strong); margin: 0 0 7px; font-weight: 600; }
.admin-greeting h1 { font-family: var(--font-display); font-size: 27px; font-weight: 700; color: var(--ink); margin: 0; }
.greet-sub { display: block; font-size: 12px; color: var(--ink-3); margin-top: 9px; }
.system-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: var(--success-soft);
  border-radius: var(--r-pill);
  padding: 8px 14px;
  font-size: var(--fs-sm);
  color: var(--success);
  flex-shrink: 0;
}
.system-pill i { width: 7px; height: 7px; border-radius: 50%; background: var(--success); }
.system-pill.warn { color: #b45309; background: #fffbeb; border-color: #fde68a; }
.system-pill.warn i { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245, 158, 11, .18); }

/* —— 统计卡 —— */
.stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.stat-card {
  display: flex;
  align-items: center;
  gap: 15px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 20px;
  min-width: 0;
  box-shadow: var(--shadow-sm);
  transition: transform .2s var(--ease-out), box-shadow .2s, border-color .2s;
}
.stat-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: var(--brand-line); }
.stat-card:nth-child(1) { background: linear-gradient(135deg, var(--surface), color-mix(in srgb, var(--surface) 72%, var(--brand-soft))); }
.stat-card:nth-child(2) { background: linear-gradient(135deg, var(--surface), color-mix(in srgb, var(--surface) 82%, var(--info-soft))); }
.stat-card:nth-child(3) { background: linear-gradient(135deg, var(--surface), color-mix(in srgb, var(--surface) 72%, var(--accent-soft))); }
.stat-card:nth-child(4) { background: linear-gradient(135deg, var(--surface), color-mix(in srgb, var(--surface) 84%, var(--surface-3))); }
.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.stat-icon svg { width: 21px; height: 21px; stroke-width: 1.8; }
.stat-copy { min-width: 0; }
.stat-card b { display: block; font-family: var(--font-display); font-size: 29px; font-weight: 700; color: var(--ink); line-height: 1.1; }
.stat-card small { display: block; font-size: 12px; color: var(--ink-3); margin: 0 0 7px; }

/* —— 图表 —— */
.admin-charts { display: grid; grid-template-columns: minmax(0, 1.85fr) minmax(280px, 1fr); gap: 14px; }
.admin-panels { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 14px; }
.chart-panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 20px;
  min-width: 0;
  box-shadow: var(--shadow-sm);
}
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 13px; }
.panel-head h3 { font-size: 15px; font-weight: 650; color: var(--ink); margin: 0; }
.panel-head span { font-size: 11px; color: var(--ink-3); }
.chart { height: 240px; width: 100%; }
.chart.donut { height: 240px; }
.chart.bar-chart { height: 220px; }

/* —— 待办审核 —— */
.pending-panel h2 { margin: 0; color: var(--ink); font-size: 17px; }
.pending-message { margin: 0 0 12px; color: var(--ink-3); font-size: var(--fs-sm); }
.pending-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(125px, 100%), 1fr)); gap: 10px; }
.pending-link {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface-2); color: var(--ink); font-size: var(--fs-sm); text-decoration: none;
}
.pending-link:hover { border-color: var(--brand); }
.pending-link .pending-count { color: var(--brand-strong); font-variant-numeric: tabular-nums; }
.audit-table { display: flex; flex-direction: column; }
.audit-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid var(--line);
  min-width: 0;
}
.audit-row:last-child { border-bottom: 0; }
.audit-type {
  font-size: 10px;
  font-weight: 550;
  padding: 4px 9px;
  border-radius: 6px;
  flex-shrink: 0;
  min-width: 42px;
  text-align: center;
  background: var(--peach);
  color: var(--on-accent-soft);
}
.audit-row > div { flex: 1; min-width: 0; }
.audit-row b { display: block; font-size: 13px; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.audit-row small { display: block; font-size: 11px; color: var(--ink-3); margin-top: 3px; }
.text-btn {
  border: 0;
  background: none;
  color: var(--brand);
  font-size: 12px;
  padding: 3px 0;
  display: inline-flex;
  gap: 7px;
  align-items: center;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.text-btn:hover { text-decoration: underline; text-underline-offset: 4px; }
.audit-empty { text-align: center; color: var(--ink-3); font-size: 12px; padding: 30px 0; }

@media (max-width: 1220px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .admin-charts, .admin-panels { grid-template-columns: minmax(0, 1fr); }
  .chart.bar-chart { height: 260px; }
}
@media (max-width: 760px) {
  .admin-greeting { align-items: flex-start; }
  .admin-greeting h1 { font-size: 21px; }
  .system-pill { display: none; }
  .stat-grid { gap: 10px; }
  .stat-card { padding: 12px; gap: 8px; }
  .stat-icon { width: 38px; height: 38px; }
  .stat-card b { font-size: 22px; }
  .chart-panel { padding: 16px; }
  .panel-head span { display: none; }
}
.trend-note { margin: 4px 0 0; font-size: 12px; color: var(--ink-2); }
</style>
