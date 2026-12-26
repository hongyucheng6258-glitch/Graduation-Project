<template>
  <div class="dashboard">
    <section class="admin-greeting">
      <CampusSky />
      <div>
        <p class="greet-date">{{ dateLabel }}</p>
        <h1>欢迎回来，校园管理员</h1>
      </div>
    </section>

    <div v-if="errors.length" class="dashboard-error" role="alert">
      <span>未能加载：{{ errors.join('、') }}。空白区域不代表没有数据。</span>
      <button class="text-btn" :disabled="loading" @click="loadDashboard">重新加载</button>
    </div>
    <section class="chart-panel pending-panel" aria-labelledby="pending-title">
      <div class="panel-head">
        <div class="pending-summary">
          <h2 id="pending-title">待办工作台</h2>
          <span class="system-pill" :class="{ warn: errors.length || pending.failed }" role="status">
            <i></i>
            {{ loading || pending.loading ? '正在更新概览' : errors.length || pending.failed ? '部分数据加载失败' : '概览数据已更新' }}
          </span>
        </div>
        <button type="button" class="text-btn" :disabled="loading || pending.loading"
          @click="loadDashboard">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M20 5v6h-6M20 10a8 8 0 1 0-1 7" />
          </svg>
          {{ pending.failed ? '重试更新' : '刷新数据' }}
        </button>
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

    <!-- 图表区 -->
    <section class="admin-charts">
      <div class="chart-panel trend-panel">
        <div class="panel-head">
          <h3>近 30 天活跃趋势</h3>
          <span>每日活跃用户（人）</span>
        </div>
        <div ref="trendRef" class="chart" role="img" aria-label="近 30 天每日活跃用户趋势图" />
        <p class="trend-note">按注册、最近一次登录、AI 调用及发布记录去重；过去仅登录且后来再次登录的用户可能漏计。</p>
      </div>
      <div class="chart-panel donut-panel">
        <div class="panel-head">
          <h3>失物状态</h3>
          <span>分布一览</span>
        </div>
        <div ref="pieRef" class="chart donut" role="img" aria-label="失物状态分布图" />
      </div>
    </section>

    <!-- 待办审核 + 模块发布量 -->
    <section class="admin-panels">
      <div class="chart-panel">
        <div class="panel-head">
          <h3>各模块发布量</h3>
          <span>内容生态一览</span>
        </div>
        <div ref="moduleRef" class="chart bar-chart" role="img" aria-label="各模块发布量柱状图" />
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
import CampusSky from '../../../../shared/CampusSky.vue'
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
    { label: '今日 AI 调用', value: overview.value.todayAiCalls ?? '-', icon: ICONS.ai, color: p.accent, soft: softOf(p.accent, 13) },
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
        xAxis: { type: 'category', data: trend.dates, axisTick: { show: false }, axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.ink2 } },
        yAxis: { type: 'value', minInterval: 1, axisLabel: { color: p.ink2 }, splitLine: { lineStyle: { color: p.line, type: 'dashed' } } },
        series: [
          {
            name: '每日活跃用户', type: 'line', smooth: .28, data: trend.dailyActiveUsers,
            showSymbol: trend.dates.length < 10, symbolSize: 7, lineStyle: { width: 3 }, color: p.brand,
            areaStyle: {
              color: {
                type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [{ offset: 0, color: p.brand + '50' }, { offset: 1, color: p.brand + '03' }]
              }
            }
          }
        ],
        grid: { left: 44, right: 18, bottom: 30, top: 18 }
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
.dashboard { display: flex; flex-direction: column; gap: var(--s-4); }
.dashboard-error {
  display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-3);
  padding: var(--s-3) var(--s-4); border: 1px solid var(--brand-line);
  border-radius: var(--r-md); background: var(--surface); color: var(--ink-2);
}

/* 紧凑问候：不与待办抢空间 */
.admin-greeting {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  min-height: 118px;
  padding: 18px 26px;
  overflow: hidden;
  background: linear-gradient(110deg, var(--brand-soft), var(--surface));
  border-radius: var(--r-lg);
  --sky-position: center 16%;
}
.admin-greeting .campus-sky {
  inset: 0 0 0 auto;
  width: min(68%, 530px);
  z-index: -1;
  mask-image: linear-gradient(90deg, transparent, black 54%);
}
.greet-date { font-size: var(--fs-xs); color: var(--brand-strong); margin: 0 0 3px; font-weight: 600; }
.admin-greeting h1 { font-family: var(--font-display); font-size: clamp(21px, 2.1vw, 26px); font-weight: 700; color: var(--ink); margin: 0; line-height: 1.3; }
.pending-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 14px; }
.panel-head .system-pill {
  display: inline-flex; align-items: center; gap: 7px;
  font-size: var(--fs-cap); color: var(--success); flex-shrink: 0;
}
.system-pill i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
.panel-head .system-pill.warn { color: var(--warning); }

/* 待办工作台优先呈现；单个卡片是直接链接而不是额外操作 */
.pending-panel .text-btn { border-color: transparent; background: var(--brand-soft); min-height: 38px; }
.pending-panel h2 { margin: 0; color: var(--ink); font-size: 18px; }
.pending-message { margin: 0 0 12px; color: var(--ink-2); font-size: var(--fs-sm); }
.pending-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(120px, 100%), 1fr)); gap: var(--s-2); }
.pending-link {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px;
  min-height: 54px; padding: 9px 12px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background: var(--surface-2); color: var(--ink); font-size: var(--fs-sm); font-weight: 500;
  text-decoration: none; transition: border-color .2s, background .2s;
}
.pending-link:hover { border-color: var(--brand); background: var(--brand-soft); }
.pending-link .pending-count {
  color: var(--brand-strong); font-size: 20px; font-weight: 700;
  font-variant-numeric: tabular-nums; line-height: 1.2;
}

/* 数据概览 */
.stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-3); }
.stat-card {
  display: flex; align-items: center; gap: var(--s-3); background: var(--surface);
  border: 1px solid var(--line); border-radius: var(--r-md);
  padding: 18px 20px; min-width: 0; box-shadow: var(--shadow-sm);
}
.stat-card .stat-icon { margin-left: auto; order: 1; }
.stat-icon {
  width: 44px; height: 44px; border-radius: var(--r-sm);
  display: grid; place-items: center; flex-shrink: 0;
}
.stat-icon svg { width: 21px; height: 21px; stroke-width: 1.8; }
.stat-copy { min-width: 0; }
.stat-card b { display: block; font-family: var(--font-display); font-size: clamp(23px, 2.2vw, 29px); font-weight: 700; color: var(--ink); line-height: 1.1; overflow-wrap: anywhere; }
.stat-card small { display: block; font-size: var(--fs-xs); color: var(--ink-3); margin: 0 0 5px; }

/* 图表：保留 ECharts 数据及交互，只调整容器与可读标签 */
.admin-charts { display: grid; grid-template-columns: minmax(0, 1.85fr) minmax(280px, 1fr); gap: var(--s-3); }
.admin-panels { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: var(--s-3); }
.chart-panel {
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md);
  padding: 18px; min-width: 0; box-shadow: var(--shadow-sm);
}
.panel-head { display: flex; align-items: center; justify-content: space-between; gap: var(--s-2); margin-bottom: var(--s-3); flex-wrap: wrap; }
.panel-head h3 { font-size: 16px; font-weight: 650; color: var(--ink); margin: 0; }
.panel-head span { font-size: var(--fs-xs); color: var(--ink-3); }
.chart { height: 240px; width: 100%; }
.chart.donut { height: 240px; }
.chart.bar-chart { height: 220px; }
.trend-note { margin: 4px 0 0; line-height: 1.65; font-size: var(--fs-xs); color: var(--ink-2); }

/* 快捷处理 */
.audit-table { display: flex; flex-direction: column; }
.audit-row { display: flex; align-items: center; gap: var(--s-3); padding: 9px 0; border-bottom: 1px solid var(--line); min-width: 0; }
.audit-row:last-child { border-bottom: 0; }
.audit-type {
  font-size: var(--fs-xs); font-weight: 550; padding: 4px 9px;
  border-radius: var(--r-xs); flex-shrink: 0; min-width: 42px; text-align: center;
  background: var(--peach); color: var(--on-accent-soft);
}
.audit-row > div { flex: 1; min-width: 0; }
.audit-row b { display: block; font-size: var(--fs-sm); color: var(--ink); overflow-wrap: anywhere; }
.audit-row small { display: block; font-size: var(--fs-xs); color: var(--ink-3); margin-top: 3px; }
.text-btn {
  border: 1px solid var(--brand-line); border-radius: var(--r-sm);
  background: var(--surface); color: var(--brand-strong);
  font-size: var(--fs-sm); font-weight: 600; min-height: var(--control-hit-size); padding: 6px 12px;
  display: inline-flex; gap: 7px; align-items: center; cursor: pointer; white-space: nowrap; flex-shrink: 0;
}
.text-btn:not(:disabled):hover { border-color: var(--brand); background: var(--brand-soft); }
.text-btn:disabled { opacity: .55; cursor: not-allowed; }
.audit-empty { text-align: center; color: var(--ink-3); font-size: var(--fs-sm); padding: 30px 0; }

@media (max-width: 1220px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .admin-charts, .admin-panels { grid-template-columns: minmax(0, 1fr); }
  .chart.bar-chart { height: 260px; }
}
@media (max-width: 760px) {
  .dashboard { gap: var(--s-3); }
  .admin-greeting { flex-wrap: wrap; align-items: flex-start; gap: var(--s-2); padding: 12px 16px; }
  .admin-greeting { min-height: 106px; --sky-position: 62% center; }
  .admin-greeting .campus-sky { width: 65%; mask-image: linear-gradient(90deg, transparent 10%, black 95%); }
  .admin-greeting h1 { font-size: 19px; }
  .greet-date { font-size: 12px; }
  .pending-summary { flex-direction: column; align-items: flex-start; }
  .pending-panel .text-btn { min-height: 44px; padding-inline: 9px; }
  .pending-grid .pending-link:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .stat-grid { gap: var(--s-2); }
  .stat-card { padding: 12px; gap: 8px; }
  .stat-icon { width: 36px; height: 36px; }
  .stat-card b { font-size: 23px; }
  .chart-panel { padding: 14px; }
  .pending-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pending-link { min-height: 48px; padding: 8px 10px; }
  .pending-link .pending-count { font-size: 18px; }
  .panel-head { align-items: center; gap: 4px 8px; }
  .chart-panel .panel-head h3 { flex: 1 1 auto; }
  .trend-note { font-size: var(--fs-xs); }
}
@media (max-width: 340px) {
  .stat-icon { display: none; }
  .pending-link { padding: 8px; font-size: 13px; }
  .admin-greeting h1 { font-size: 17px; }
}
</style>
