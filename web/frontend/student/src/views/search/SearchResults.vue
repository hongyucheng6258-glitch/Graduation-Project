<template>
  <div class="search-page">
    <h1 class="campus-heading">校园搜索</h1>
    <form class="search-form" role="search" aria-label="在结果页搜索" @submit.prevent="submit">
      <el-input :prefix-icon="Search" v-model="query" aria-label="校园搜索关键词" placeholder="输入关键词，例如读书会" clearable>
      </el-input>
      <el-button type="primary" round native-type="submit">搜索</el-button>
    </form>
    <div v-if="!keyword" class="browse">
      <h2>按频道浏览</h2>
      <RouterLink v-for="source in sources" :key="source.type" :to="source.path">
        <el-icon><component :is="categories[source.type]" /></el-icon>{{ source.label }}
        <el-icon><ArrowRight /></el-icon>
      </RouterLink>
    </div>
    <div v-else>
    <div class="chips" role="group" aria-label="结果分类">
      <button type="button" class="chip" :aria-pressed="activeType === ''" @click="activeType = ''">全部 {{ incomplete ? '' : totalCount }}</button>
      <button
        v-for="sec in sections"
        :key="sec.type"
        type="button" class="chip" :aria-pressed="activeType === sec.type"
        @click="activeType = sec.type"
      >{{ sec.label }} {{ sec.error || sec.loading ? '' : sec.total }}</button>
    </div>

    <!-- 结果列表（单列，关键词高亮） -->
    <div class="result-sections">
      <section v-for="section in visibleSections" :key="section.type" class="result-section" :aria-label="section.label">
        <header>
          <div>
            <h2>{{ section.label }}</h2>
            <span v-if="!section.loading && !section.error">显示 {{ section.items.length }} / {{ section.total }} 条</span>
          </div>
          <RouterLink v-if="!section.loading && !section.error && section.total" class="text-btn"
            :to="{ path: section.path, query: { q: keyword } }">查看全部</RouterLink>
        </header>
        <p v-if="section.error" class="section-state" role="alert">
          此分类查询失败。<button type="button" class="text-btn" @click="loadSection(section)">重试</button>
        </p>
        <p v-else-if="section.loading" class="section-state" role="status">正在查询…</p>
        <p v-else-if="!section.total" class="section-state">没有找到相关内容。</p>
        <div v-else class="result-list">
          <RouterLink v-for="item in section.items" :key="item.key" :to="item.to">
            <img v-if="item.image" :src="item.image" alt="" loading="lazy" @error="item.image = ''" />
            <span v-else class="fallback"><el-icon><component :is="categories[section.type]" /></el-icon></span>
            <div class="result-body">
              <strong v-html="highlight(item.title)"></strong>
              <span v-html="highlight(item.meta)"></span>
            </div>
            <el-icon><ArrowRight /></el-icon>
          </RouterLink>
        </div>
      </section>
    </div>
    <EmptyBox v-if="!visibleSections.length" description="没有找到相关内容" />
    </div>
  </div>
</template>

<script setup>
import { lookupPlaces, mapRoute } from '../../utils/placeLinks.mjs'
import { listNotice } from '../../api/notice'
import { listPartner } from '../../api/partner'
import { listQuestion } from '../../api/qa'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, Calendar, ChatRound, ShoppingBag, Search, Location } from '@element-plus/icons-vue'
import { firstValidImage } from '../../utils/image.mjs'
import EmptyBox from '../../components/EmptyBox.vue'
import { listActivity } from '../../api/activity'
import { listIdle } from '../../api/idle'
import { listLostFound } from '../../api/lostfound'
import { listPost } from '../../api/post'

const route = useRoute()
const router = useRouter()
const keyword = computed(() => String(route.query.q || '').trim())
const query = ref(keyword.value)
const sections = ref([])
const activeType = ref('')
const categories = { place: Location, notice: Calendar, partner: ChatRound, qa: ChatRound, activity: Calendar, idle: ShoppingBag, lost: Location, post: ChatRound }
const sources = [
  { type: 'place', label: '校园地点', path: '/campus-3d', request: ({keyword}) => lookupPlaces(keyword),
    map: p => ({ key:p.id, title:p.name, meta:p.category + ' · 预览室外路线', to:mapRoute(p) }) },
  { type: 'notice', label: '校园公告', path: '/notice', request:listNotice,
    map: n => ({ key:n.id, title:n.title, meta:n.publishTime?.slice(0,10), to:'/notice/detail/'+n.id }) },
  { type: 'partner', label: '学习搭子', path: '/partner', request:listPartner,
    map: p => ({ key:p.id, title:p.subject + ' · ' + (p.goal || '一起学习'), meta:p.schedule, to:{path:'/partner',query:{q:p.subject}} }) },
  { type: 'qa', label: '互助问答', path: '/qa', request:listQuestion,
    map: q => ({ key:q.id, title:q.title, meta:q.category, to:'/qa/detail/'+q.id }) },
  { type: 'activity', label: '校园活动', path: '/activity', request: listActivity,
    map: item => ({ key: item.id, title: item.title, meta: item.location || '地点待定', to: `/activity/detail/${item.id}` }) },
  { type: 'idle', label: '闲置物品', path: '/idle', request: listIdle,
    map: item => ({ key: item.id, title: item.title, meta: item.expectItem ? `期望换：${item.expectItem}` : '闲置互换', to: `/idle/detail/${item.id}` }) },
  { type: 'lost', label: '失物招领', path: '/lostfound', request: listLostFound,
    map: item => ({ key: item.id, title: item.title, meta: item.location || '地点未知', to: `/lostfound/detail/${item.id}` }) },
  { type: 'post', label: '校园动态', path: '/social', request: listPost,
    map: item => ({ key: item.id, title: item.content || '校园动态', meta: item.authorName || item.nickname || '校园同学', to: `/social?post=${item.id}` }) }
]

/** 当前展示的 section（按 chip 过滤） */
const visibleSections = computed(() =>
  sections.value.filter(section => activeType.value ? section.type === activeType.value : section.total || section.error || section.loading)
)

const totalCount = computed(() => sections.value.reduce((sum, section) => sum + section.total, 0))
const incomplete = computed(() => sections.value.some(section => section.loading || section.error))

/** 关键词高亮：先转义 HTML，再包 <mark> */
function escHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
function highlight(text) {
  const esc = escHtml(text)
  if (!keyword.value) return esc
  const kw = escHtml(keyword.value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return esc.replace(new RegExp(kw, 'gi'), (m) => `<mark>${m}</mark>`)
}

function rows(res) {
  return Array.isArray(res) ? res : (res?.list || [])
}

function submit() {
  const q = query.value.trim()
  router.push({ path: '/search', query: q ? { q } : {} })
}

async function loadSection(section) {
  section.loading = true
  section.error = false
  try {
    const result = await section.request({ keyword: section.keyword, pageNum: 1, pageSize: 4 })
    section.items = rows(result).map(item => ({ ...section.map(item), image: firstValidImage(item) }))
    section.total = Number(result?.total ?? section.items.length)
  } catch {
    section.error = true
  } finally {
    section.loading = false
  }
}

watch(keyword, value => {
  query.value = value
  activeType.value = ''
  sections.value = value ? sources.map(source => ({ ...source, keyword: value, items: [], total: 0, error: false, loading: true })) : []
  sections.value.forEach(loadSection)
}, { immediate: true })
</script>

<style scoped>
.search-page { max-width: 960px; min-width: 0; margin-inline: auto; }
.search-form {
  display: flex; align-items: center; margin: 20px 0 16px; gap: 8px; padding: 6px 6px 6px 16px;
  border-radius: var(--r-pill); background: var(--surface); border: 1px solid var(--line-strong);
}
.search-form:focus-within { border-color: var(--brand); }
.search-form :deep(.el-input) { --el-input-height: var(--ui-touch); min-width: 0; }
.search-form :deep(.el-input__wrapper) { padding: 0; background: transparent; box-shadow: none; }
.search-form :deep(.el-input__inner) { font-size: 16px; }
.search-form :deep(.el-input__icon) { font-size: 19px; }
.search-form .el-button { min-height: var(--ui-touch); padding-inline: 26px; font-size: var(--fs-body); }
.browse { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.browse h2 { grid-column: 1/-1; font-size: var(--fs-h3); margin: 13px 0 4px; }
.browse a { display: flex; align-items: center; gap: 12px; background: var(--surface); border-radius: var(--r-md); border: 1px solid var(--line); padding: 20px; font-weight: 600; }
.browse a:hover { color: var(--brand); border-color: var(--brand-line); }
.browse a > .el-icon:first-child { color: var(--brand); font-size: 22px; }
.browse a > .el-icon:last-child { margin-left: auto; color: var(--ink-3); }
.chips { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-bottom: 18px; }
.chip { position: relative; min-height: var(--ui-touch); padding: 0; border: 0; background: none; color: var(--ink-3); font: 500 var(--fs-body)/1.5 var(--font-sans); cursor: pointer; }
.chip:hover, .chip[aria-pressed='true'] { color: var(--brand); }
.chip[aria-pressed='true'] { font-weight: 650; }
.chip[aria-pressed='true']::after { content: ''; position: absolute; bottom: 2px; left: calc(50% - 16px); width: 32px; height: 4px; border-radius: 90% 10% 60% 30%; transform: rotate(-4deg); background: currentColor; }
.result-sections { display: grid; gap: 20px; }
.result-section { min-width: 0; border: 1px solid var(--line); border-radius: var(--r-lg); background: var(--surface); overflow: hidden; padding: 12px 24px 5px; }
.result-section header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 10px; margin-bottom: 8px; }
.result-section header div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; }
.result-section h2 { font-size: var(--fs-h3); }
.result-section header span { color: var(--ink-3); font-size: var(--fs-xs); }
.result-section .text-btn { min-height: var(--ui-touch); font-size: var(--fs-sm); font-weight: 600; }
.section-state { padding: 12px 0 20px; color: var(--ink-2); font-size: var(--fs-sm); }
.result-list > a { display: flex; align-items: center; gap: 16px; min-width: 0; padding: 14px 0; border-top: 1px solid var(--line); }
.result-list > a > .el-icon { margin-left: auto; flex: none; color: var(--ink-3); }
.result-list img, .fallback { width: 78px; height: 60px; border-radius: 10px; object-fit: cover; flex: none; }
.fallback { display: grid; place-items: center; background: var(--brand-soft); color: var(--brand); font-size: 22px; }
.result-body { min-width: 0; overflow-wrap: anywhere; }
.result-body strong { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; line-height: 1.55; }
.result-body span { display: block; margin-top: 5px; color: var(--ink-3); font-size: var(--fs-sm); }
.result-list > a:hover strong { color: var(--brand); }
.result-list :deep(mark) { border-radius: 4px; padding-inline: 2px; color: var(--ink); background: var(--gold-soft); }
@media (max-width: 640px) {
  .search-form { margin: 14px 0 10px; padding: 3px 3px 3px 13px; }
  .search-form .el-button { padding-inline: 19px; }
  .browse { grid-template-columns: 1fr; gap: 10px; }
  .browse a { padding: 15px; }
  .chips { gap: 0 17px; margin-bottom: 12px; }
  .chip { font-size: var(--fs-sm); }
  .result-section { padding: 8px 14px 4px; }
  .result-section header { margin-bottom: 2px; }
  .result-section h2 { font-size: var(--fs-body); }
  .result-section .text-btn { font-size: var(--fs-xs); }
  .result-list > a { gap: 10px; }
  .result-list img, .fallback { width: 60px; height: 56px; }
  .result-body span { font-size: var(--fs-xs); }
}
</style>
